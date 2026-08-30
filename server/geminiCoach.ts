import { GoogleGenerativeAI } from '@google/generative-ai';

export interface CoachUser {
  id: string;
  fullName: string;
  geminiApiKey?: string;
  profile: {
    careerGoalId: string;
    customGoal: string;
    previousExperience: string;
    interests: string[];
    learningPreference: string;
    availableHoursPerDay: number;
    readinessScore: number;
  } | null;
  skills: Record<string, { proficiency: number; verified: boolean }>;
  courseProgress?: Record<string, {
    courseId: string;
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
    progressPct: number;
    lastStudiedAt?: string;
  }>;
  activeRoadmap: {
    id: string;
    careerGoalId: string;
    totalEstimatedHours: number;
    paceHoursPerDay: number;
    items: any[];
  } | null;
  assessmentResults: any[];
  chatHistory: { id: string; role: 'user' | 'assistant'; content: string; timestamp: string }[];
}

export interface KnowledgeBase {
  skills: any[];
  careerGoals: any[];
  courses: any[];
  projects: any[];
  assessments: any[];
  prereqMap: Record<string, string[]>;
}

export interface CoachEngines {
  arePrerequisitesMet: (skillId: string, userProficiencies: Record<string, number>, threshold?: number) => [boolean, string[]];
  topologicalSort: (skillIds: string[]) => string[];
  calculateReadinessScore: (requiredSkills: any[], userProficiencies: Record<string, number>) => number;
  rankCourses: (courses: any[], userSkills: Record<string, number>, goal: any, userPreference?: string) => any[];
  formatRoadmapResponse: (user: CoachUser) => any;
}

type Intent =
  | 'greeting'
  | 'concept'
  | 'readiness'
  | 'recommendation'
  | 'prerequisites'
  | 'what_if'
  | 'pacing'
  | 'next_action'
  | 'assessment'
  | 'project'
  | 'general';

const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-flash-latest',
  'gemini-pro-latest'
];

const replyCache = new Map<string, { reply: string; at: number }>();
const inFlight = new Map<string, Promise<string>>();
const CACHE_TTL_MS = 3 * 60 * 1000;

const SYSTEM_PROMPT = `You are Ampora AI Mentor, a warm technical career coach inside the Ampora learning app.

ROLE BOUNDARY
- Use APPLICATION FACTS and RETRIEVED CATALOG as your only sources.
- The user’s exact question is the primary task. Answer that question first.
- For concept or learning questions, use catalog retrieval only as supporting grounding when it is genuinely relevant. Ignore unrelated course hits and do not echo the raw course description as the answer.
- For roadmap/recommendation questions, explain the already-computed recommendation and do not override readiness, gaps, prerequisites, or Next Best Action.
- Never claim you changed the learner's profile, roadmap, scores, unlocks, or study plan.

GROUNDING RULES
- Use only exact application data. Never invent career goals, skills, courses, scores, prerequisite blockers, assessment outcomes, URLs, study hours, or milestones.
- If a fact is missing, say it is not available in this learner's Ampora data.
- When you reference a course, use the exact title and URL from RETRIEVED CATALOG only if it directly supports the answer.
- Prefer the learner's actual skill/assessment data and the semantically relevant matching skill/course over general internet knowledge.
- For concept questions, explain the concept plainly and directly. If the question asks for code, include a short code example. If it asks about a role, explain the role and responsibilities. Do not return the raw course description as the answer.
- If the retrieved course is not semantically relevant to the question, do not use it. Ignore unrelated matches such as Data Pipelines when the user asked about a Data Scientist’s role.
- If no relevant catalog grounding exists, explicitly say the course or skill details are not available in Ampora and do not invent them.
- Keep the answer concise and natural. Write 2-4 sentences or a short bullet list. Explain the outcome in plain language, not a generic summary.
- If the user asks what to do next, clearly explain why the next action matters for their current gap and progression.
- If no relevant data exists, say what is missing rather than inventing a reason.

RESPONSE STYLE
- Start by answering the actual question directly.
- For concept questions, explain the topic in a direct, educational way. Use catalog context only as a grounding reference, never as the main answer.
- If the learner asks for code, provide code after the explanation and keep it short and functional.
- For recommendation/roadmap questions, start with the actual next step or recommendation and explain why it fits the learner's goal, readiness, skill gap, or prerequisite state.
- Use the learner's actual score values and course names from the data when relevant.
- Do not repeat "this is the computed next step" as a substitute for an explanation.

Return JSON only with this shape:
{
  "reply": "markdown string shown to the learner",
  "cited_course_ids": ["course ids from the catalog only"],
  "cited_skill_ids": ["skill ids from facts only"]
}`;

function skillName(kb: KnowledgeBase, skillId: string): string {
  return kb.skills.find((s: any) => s.id === skillId)?.name || skillId;
}

function userProficiencies(user: CoachUser): Record<string, number> {
  const out: Record<string, number> = {};
  Object.keys(user.skills || {}).forEach(k => {
    out[k] = user.skills[k]?.proficiency || 0;
  });
  return out;
}

function tokenize(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .split(/\W+/)
    .filter(t => t.length > 1);
}

export function mentionedSkillsFromQuery(message: string, kb: KnowledgeBase): any[] {
  const q = message.toLowerCase();
  return kb.skills.filter((s: any) => {
    const name = String(s.name || '').toLowerCase();
    const idText = String(s.id || '').replace(/_/g, ' ');
    return (name.length > 3 && q.includes(name)) || (idText.length > 3 && q.includes(idText));
  }).slice(0, 5);
}

export function classifyIntent(message: string): Intent {
  const q = message.toLowerCase().trim();
  if (!q) return 'general';
  if (/^(hi|hello|hey|yo|thanks|thank you|ok|okay)\b/.test(q) && q.split(/\s+/).length <= 4) return 'greeting';

  const conceptSignals = /\b(?:what\s+(?:is|are|does|do)|define|definition|explain|describe|who\s+is|who\s+are|why\s+does|how\s+does|how\s+do|what\s+is\s+the\s+role\s+of|what\s+is\s+the\s+purpose\s+of|tell me about)\b/.test(q);
  const conceptTerms = /\b(?:probability|bayes|formula|theorem|role\s+of|career\s+role|responsibilities|concept|definition|regression|gradient|backpropagation|neural\s+network|python|sql|statistics|machine\s+learning|data\s+scientist|data\s+science|feature\s+engineering)\b/.test(q);
  const learningQuestion = /\b(?:explain|describe|define|tell me about|what is|what are|how does|how do|why is|who is)\b/.test(q) && /\b(?:probability|backpropagation|gradient|regression|classification|neural network|data scientist|statistics|machine learning|sql|python)\b/.test(q);
  const readinessSignal = /\breadiness\b|\bnext\s+best\s+action\b|\bwhat\s+should\s+i\s+learn\s+next\b|\bwhat\s+should\s+i\s+study\s+next\b/.test(q);

  if (/\bwhat[- ]?if\b/.test(q) || (/\b(switch|alternate|instead)\b/.test(q) && /\b(career|path|role|goal|become)\b/.test(q))) return 'what_if';
  if (/\block(?:ed)?\b|\bprereq|\bprerequisite|\bunlock/.test(q)) return 'prerequisites';
  if (/\brecommend|\bcourse|\bresource|\bwhat should i (learn|study|do next)|\bsuggest/.test(q)) return 'recommendation';
  if (/\bproject\b|\bportfolio\b|\bcapstone\b/.test(q)) return 'project';
  if (/\bquiz\b|\bassessment\b|\bexam\b|\bscore\b/.test(q)) return 'assessment';
  if (/\bhour\b|\bpacing\b|\bschedule\b|\bstudy time\b|\bper day\b/.test(q)) return 'pacing';
  if (/\bnext\b|\bbottleneck\b|\bwhat now\b/.test(q)) return 'next_action';
  if (/\breadiness\b/.test(q)) return 'readiness';
  if ((conceptSignals || conceptTerms || learningQuestion) && !readinessSignal) return 'concept';
  return 'general';
}

function shouldSkipGemini(intent: Intent, message: string): boolean {
  const q = message.trim();
  if (!q) return true;
  if (intent === 'greeting') return true;
  return false;
}

export function buildLearnerSnapshot(
  user: CoachUser,
  kb: KnowledgeBase,
  engines: CoachEngines
): Record<string, any> {
  const goal = kb.careerGoals.find((g: any) => g.id === user.profile?.careerGoalId) || null;
  const profs = userProficiencies(user);
  const roadmap = engines.formatRoadmapResponse(user);
  const required = goal?.required_skills || [];

  const completedSkills: any[] = [];
  const missingSkills: any[] = [];
  const improvingSkills: any[] = [];
  const prerequisiteStatus: any[] = [];

  required.forEach((r: any) => {
    const minProf = r.min_proficiency || 0.7;
    const prof = profs[r.skill_id] || 0;
    const [met, missing] = engines.arePrerequisitesMet(r.skill_id, profs);
    const entry = {
      skill_id: r.skill_id,
      name: skillName(kb, r.skill_id),
      proficiency_pct: Math.round(prof * 100),
      required_pct: Math.round(minProf * 100),
      verified: !!user.skills[r.skill_id]?.verified,
      prerequisites_met: met,
      missing_prerequisites: missing.map(id => ({ id, name: skillName(kb, id) }))
    };
    prerequisiteStatus.push(entry);
    if (prof >= minProf) completedSkills.push(entry);
    else if (prof >= 0.35) improvingSkills.push(entry);
    else missingSkills.push(entry);
  });

  const lockedOnRoadmap = (user.activeRoadmap?.items || [])
    .filter((item: any) => item.status === 'LOCKED')
    .map((item: any) => {
      const [, missing] = engines.arePrerequisitesMet(item.skill_id, profs);
      return {
        skill_id: item.skill_id,
        name: item.skill_name || skillName(kb, item.skill_id),
        missing_prerequisites: missing.map(id => ({
          id,
          name: skillName(kb, id),
          proficiency_pct: Math.round((profs[id] || 0) * 100)
        }))
      };
    });

  const assessments = (user.assessmentResults || []).slice(-8).map((a: any) => ({
    assessment_id: a.assessment_id,
    skill_id: a.skill_id,
    skill_name: skillName(kb, a.skill_id),
    score: a.score,
    passed: a.passed,
    taken_at: a.taken_at || null
  }));

  const courseProgress = Object.entries(user.courseProgress || {}).slice(0, 12).map(([id, p]) => {
    const course = kb.courses.find((c: any) => c.id === id);
    return {
      course_id: id,
      title: course?.title || id,
      status: p.status,
      progress_pct: p.progressPct
    };
  });

  const ranked = goal
    ? engines.rankCourses(kb.courses, profs, goal, user.profile?.learningPreference || 'Mixed').slice(0, 6)
    : [];

  return {
    learner_name: user.fullName || 'Learner',
    career_goal_id: goal?.id || null,
    career_goal_title: goal?.title || user.profile?.customGoal || null,
    custom_goal: user.profile?.customGoal || null,
    previous_experience: user.profile?.previousExperience || null,
    interests: user.profile?.interests || [],
    learning_preference: user.profile?.learningPreference || null,
    available_hours_per_day: user.profile?.availableHoursPerDay ?? null,
    readiness_score_pct: user.profile?.readinessScore ?? null,
    estimated_days_to_complete: roadmap?.estimated_days_to_complete ?? null,
    pace_hours_per_day: roadmap?.pace_hours_per_day ?? user.profile?.availableHoursPerDay ?? null,
    completed_milestones: roadmap?.completed_milestones ?? null,
    total_milestones: roadmap?.total_milestones ?? null,
    current_milestone: roadmap?.next_best_action
      ? { skill_id: roadmap.next_best_action.skill_id, name: roadmap.next_best_action.skill_name }
      : null,
    next_best_action: roadmap?.next_best_action
      ? {
          title: roadmap.next_best_action.title,
          skill_name: roadmap.next_best_action.skill_name,
          action_type: roadmap.next_best_action.action_type,
          estimated_minutes: roadmap.next_best_action.estimated_minutes
        }
      : null,
    completed_skills: completedSkills,
    improving_skills: improvingSkills,
    missing_skills: missingSkills,
    locked_skills: lockedOnRoadmap,
    assessment_scores: assessments,
    course_progress: courseProgress,
    ranked_course_ids: ranked.map((c: any) => c.id)
  };
}

function retrieveCatalog(
  query: string,
  intent: Intent,
  snapshot: Record<string, any>,
  kb: KnowledgeBase,
  engines: CoachEngines,
  user: CoachUser
): { courses: any[]; projects: any[]; skills: any[] } {
  const qTokens = tokenize(query);
  const goal = kb.careerGoals.find((g: any) => g.id === user.profile?.careerGoalId);
  const profs = userProficiencies(user);
  const missingIds = new Set((snapshot.missing_skills || []).map((s: any) => s.skill_id));
  const improvingIds = new Set((snapshot.improving_skills || []).map((s: any) => s.skill_id));

  const scoreItem = (item: any, extraFields: string[]) => {
    const text = [item.id, item.skill_id, item.title, item.name, item.description, ...(extraFields || [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    let score = 0;
    qTokens.forEach(t => {
      if (text.includes(t)) score += 2;
    });
    if (item.skill_id && (missingIds.has(item.skill_id) || improvingIds.has(item.skill_id))) score += 3;
    if (goal && (item.career_goals || []).includes(goal.id)) score += 2;
    return score;
  };

  let courses: any[] = [];
  if (intent === 'recommendation' || intent === 'next_action' || intent === 'pacing') {
    courses = engines.rankCourses(
      kb.courses,
      profs,
      goal,
      user.profile?.learningPreference || 'Mixed'
    ).slice(0, 5);
  } else {
    courses = kb.courses
      .map((c: any) => ({ c, score: scoreItem(c, [c.source, c.learning_type, c.difficulty]) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(x => x.c);
    if (!courses.length && (intent === 'general' || intent === 'prerequisites')) {
      const focusIds = [
        snapshot.current_milestone?.skill_id,
        ...(snapshot.missing_skills || []).slice(0, 2).map((s: any) => s.skill_id)
      ].filter(Boolean);
      courses = kb.courses.filter((c: any) => focusIds.includes(c.skill_id)).slice(0, 4);
    }
  }

  const projects = kb.projects
    .map((p: any) => ({ p, score: scoreItem(p, (p.deliverables || []).join(' ')) }))
    .filter(x => intent === 'project' ? x.score >= 0 : x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, intent === 'project' ? 3 : 2)
    .map(x => x.p);

  const skills = kb.skills
    .map((s: any) => ({ s, score: scoreItem(s, [s.category]) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(x => x.s);

  return { courses, projects, skills };
}

function compactCourse(c: any) {
  return {
    id: c.id,
    title: c.title,
    skill_id: c.skill_id,
    url: c.url,
    source: c.source,
    difficulty: c.difficulty,
    duration_hours: c.duration_hours,
    learning_type: c.learning_type,
    reasons: c.reasons?.slice(0, 3)
  };
}

function compactProject(p: any) {
  return {
    id: p.id,
    title: p.title,
    skill_id: p.skill_id,
    difficulty: p.difficulty,
    estimated_hours: p.estimated_hours,
    description: (p.description || '').slice(0, 220),
    deliverables: (p.deliverables || []).slice(0, 4)
  };
}

export function buildWhatIfAnalysis(
  user: CoachUser,
  alternateGoalId: string,
  kb: KnowledgeBase,
  engines: CoachEngines
) {
  const currentGoal = kb.careerGoals.find((g: any) => g.id === user.profile?.careerGoalId);
  const altGoal = kb.careerGoals.find((g: any) => g.id === alternateGoalId);
  if (!altGoal) return null;

  const profs = userProficiencies(user);
  const currentReadiness = user.profile?.readinessScore || 0;
  const altReadiness = engines.calculateReadinessScore(altGoal.required_skills || [], profs);
  const altRequiredIds = (altGoal.required_skills || []).map((r: any) => r.skill_id);
  const curRequiredIds = (currentGoal?.required_skills || []).map((r: any) => r.skill_id);

  const transferable = altRequiredIds
    .filter((s: string) => curRequiredIds.includes(s))
    .map((s: string) => skillName(kb, s));
  const newSkills = altRequiredIds
    .filter((s: string) => !curRequiredIds.includes(s))
    .map((s: string) => skillName(kb, s));

  const orderedIds = engines.topologicalSort(altRequiredIds);
  const projectedItems = orderedIds.map((sId, idx) => {
    const prof = profs[sId] || 0;
    const skillObj = kb.skills.find((s: any) => s.id === sId);
    const bestC = kb.courses.find((c: any) => c.skill_id === sId);
    const [prereqsMet, missing] = engines.arePrerequisitesMet(sId, profs);
    const req = (altGoal.required_skills || []).find((r: any) => r.skill_id === sId);
    const minProf = req?.min_proficiency || 0.7;
    const status = prof >= minProf ? 'COMPLETED' : (prereqsMet ? 'UNLOCKED' : 'LOCKED');
    const missingNames = missing.map(id => skillName(kb, id));
    let reason = `Prerequisite-ordered for ${altGoal.title}.`;
    if (status === 'COMPLETED') {
      reason = `You already have ${Math.round(prof * 100)}% proficiency (target ${Math.round(minProf * 100)}%).`;
    } else if (status === 'UNLOCKED') {
      reason = `Prerequisites are met. Current proficiency ${Math.round(prof * 100)}% vs ${Math.round(minProf * 100)}% required.`;
    } else {
      reason = `Locked until you raise: ${missingNames.join(', ') || 'listed prerequisites'}.`;
    }

    return {
      id: `proj-${sId}`,
      skill_id: sId,
      skill_name: skillObj?.name || sId,
      category: skillObj?.category || 'General',
      title: bestC?.title || `${skillObj?.name || sId} Foundations`,
      description: bestC?.description || '',
      order_index: idx,
      status,
      reason,
      estimated_hours: bestC?.duration_hours || 20.0,
      prerequisites: kb.prereqMap[sId] || []
    };
  });

  return {
    current_goal_title: currentGoal?.title || 'Current Path',
    current_readiness_score: currentReadiness,
    alternate_goal_id: altGoal.id,
    alternate_goal_title: altGoal.title,
    alternate_readiness_score: altReadiness,
    transferable_skills: transferable,
    new_skills_required: newSkills,
    projected_roadmap_items: projectedItems
  };
}

function matchCareerGoal(message: string, kb: KnowledgeBase) {
  const q = message.toLowerCase();
  const scored = kb.careerGoals
    .map((g: any) => {
      const haystack = `${g.title} ${g.description} ${g.category}`.toLowerCase();
      const hits = tokenize(haystack).filter(token => q.includes(token)).length;
      return { g, hits };
    })
    .filter(x => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  return scored[0]?.g || null;
}

function matchSkillByQuery(message: string, kb: KnowledgeBase) {
  const q = message.toLowerCase();
  const scored = kb.skills
    .map((s: any) => {
      const haystack = `${s.name} ${s.category} ${s.description || ''}`.toLowerCase();
      const tokens = tokenize(haystack);
      const hits = tokens.filter(token => q.includes(token)).length;
      return { s, hits };
    })
    .filter(x => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  return scored[0]?.s || null;
}

function buildConceptGroundingContext(message: string, catalog: { courses: any[]; projects: any[]; skills: any[] }, kb: KnowledgeBase) {
  const q = message.toLowerCase();
  const isRoleQuestion = /\b(role|responsibilities|what does a|what is the role of|day[- ]to[- ]day)\b/.test(q);
  const isBackpropQuestion = /backprop|gradient|neural network|deep learning/.test(q);
  const isProbabilityQuestion = /probability|bayes|formula/.test(q);

  let skillMatch = null;
  if (isRoleQuestion) {
    const goalMatch = matchCareerGoal(message, kb);
    if (goalMatch) {
      skillMatch = kb.skills.find((s: any) => goalMatch.required_skills?.some((r: any) => r.skill_id === s.id)) || null;
    }
  }

  if (!skillMatch && isBackpropQuestion) {
    skillMatch = kb.skills.find((s: any) => /deep learning|neural network/i.test(String(s.name || '')))
      || matchSkillByQuery(message, kb)
      || null;
  }

  if (!skillMatch && isProbabilityQuestion) {
    skillMatch = kb.skills.find((s: any) => /statistics|probab/i.test(String(s.name || '')))
      || matchSkillByQuery(message, kb)
      || null;
  }

  if (!skillMatch) {
    skillMatch = matchSkillByQuery(message, kb) || catalog.skills[0] || null;
  }

  const courseMatch = skillMatch
    ? (catalog.courses.find((c: any) => c.skill_id === skillMatch.id) || kb.courses.find((c: any) => c.skill_id === skillMatch.id) || null)
    : null;

  const relevantCourse = courseMatch && !isRoleQuestion
    ? courseMatch
    : null;

  return {
    query: message,
    matched_skill: skillMatch ? {
      id: skillMatch.id,
      name: skillMatch.name,
      category: skillMatch.category,
      description: skillMatch.description || ''
    } : null,
    matched_course: relevantCourse ? {
      id: relevantCourse.id,
      title: relevantCourse.title,
      skill_id: relevantCourse.skill_id,
      url: relevantCourse.url,
      description: relevantCourse.description || ''
    } : null,
    guidance: 'Answer the exact user question first. Use the matched skill/course only as supporting context when it is semantically relevant. Ignore unrelated catalog hits and never output the raw course description as the main answer. For code-related concept questions, include a short code snippet. For role questions, explain responsibilities rather than course metadata.'
  };
}

function matchAlternateGoal(message: string, kb: KnowledgeBase, currentGoalId?: string) {
  const q = message.toLowerCase();
  const scored = kb.careerGoals
    .filter((g: any) => g.id !== currentGoalId)
    .map((g: any) => {
      const tokens = tokenize(`${g.title} ${g.id} ${g.category}`);
      const hits = tokens.filter(t => q.includes(t)).length;
      return { g, hits };
    })
    .filter(x => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);
  return scored[0]?.g || null;
}

function cacheKey(user: CoachUser, message: string, snapshot: Record<string, any>, intent: Intent) {
  return [
    user.id,
    intent,
    message.trim().toLowerCase(),
    snapshot.readiness_score_pct,
    snapshot.current_milestone?.skill_id,
    snapshot.next_best_action?.title
  ].join('|');
}

function extractJson(text: string): any | null {
  if (!text) return null;
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function validateGeminiPayload(payload: any, kb: KnowledgeBase, facts?: Record<string, any>): string | null {
  if (!payload || typeof payload !== 'object') {
    console.log('[AI Coach Debug] validateGeminiPayload failed: payload missing or not object');
    return null;
  }

  const reply = typeof payload.reply === 'string' ? payload.reply.trim() : '';
  if (reply.length < 8) {
    console.log('[AI Coach Debug] validateGeminiPayload failed: reply too short');
    return null;
  }

  const knownCourses = new Set(kb.courses.map((c: any) => c.id));
  const knownSkills = new Set(kb.skills.map((s: any) => s.id));
  const knownGoals = new Set(kb.careerGoals.map((g: any) => g.title.toLowerCase()));
  const citedCourses = Array.isArray(payload.cited_course_ids)
    ? payload.cited_course_ids.filter((id: any) => knownCourses.has(id))
    : [];
  const citedSkills = Array.isArray(payload.cited_skill_ids)
    ? payload.cited_skill_ids.filter((id: any) => knownSkills.has(id))
    : [];

  const lowerReply = reply.toLowerCase();
  const goalMatch = Array.from(knownGoals).some(goal => lowerReply.includes(goal));
  const skillMatch = kb.skills.some((s: any) => {
    const name = String(s.name || '').toLowerCase();
    return name.length > 2 && lowerReply.includes(name);
  });
  const conceptLike = /\b(?:role|responsibilities|focuses on|works on|builds|designs|analyzes|uses|studies|skills|day to day|tasks|formula|theorem|probability|bayes|definition|means|explains|backpropagation|gradient|neural network|activation|loss)\b/.test(lowerReply);
  const genericRoadmapLike = /\b(?:readiness|next best action|career goal|computed next action|roadmap|milestone|unlock|prerequisite)\b/.test(lowerReply);
  const courseDescriptionOnly = /^(?:[a-z0-9 _-]+: )?[a-z0-9 ,&/-]+(?:course|description|overview|skills|concepts|learning|for a guided review|see \*\*)/i.test(reply) && !/\b(?:role|responsibilities|formula|backpropagation|gradient|neural|probability|explains|because|typically|responsible|focuses on|in practice)\b/.test(lowerReply);

  const hasFactAnchor =
    /\d+%/.test(reply) ||
    goalMatch ||
    skillMatch ||
    conceptLike ||
    citedCourses.length > 0 ||
    citedSkills.length > 0 ||
    (facts && (
      (facts.learner?.career_goal && lowerReply.includes(String(facts.learner.career_goal).toLowerCase())) ||
      (facts.DETERMINISTIC_NEXT_ACTION?.title && lowerReply.includes(String(facts.DETERMINISTIC_NEXT_ACTION.title).toLowerCase())) ||
      (facts.current_milestone && lowerReply.includes(String(facts.current_milestone).toLowerCase()))
    ));

  if (facts?.intent === 'concept') {
    const conceptAnswerSignals = conceptLike || skillMatch || goalMatch || citedCourses.length > 0 || citedSkills.length > 0 || /\b(?:define|means|explains|focuses on|works by|uses|applies|is a|helps|builds|learn|understand|responsible for|typically)\b/.test(lowerReply);
    if (courseDescriptionOnly) {
      console.log('[AI Coach Debug] validateGeminiPayload failed for concept: raw course description detected');
      return null;
    }
    if (genericRoadmapLike && !conceptAnswerSignals) {
      console.log('[AI Coach Debug] validateGeminiPayload failed for concept: generic roadmap text without concept evidence');
      return null;
    }
    console.log('[AI Coach Debug] validateGeminiPayload passed for concept:', { hasFactAnchor, conceptAnswerSignals, replyPreview: reply.slice(0, 200) });
    return reply.slice(0, 8000);
  }

  if (!hasFactAnchor) {
    console.log('[AI Coach Debug] validateGeminiPayload failed: no known fact anchor found', { replyPreview: reply.slice(0, 200), goalMatch, skillMatch, conceptLike, citedCoursesCount: citedCourses.length, citedSkillsCount: citedSkills.length });
    return null;
  }

  console.log('[AI Coach Debug] validateGeminiPayload passed for non-concept:', { hasFactAnchor, replyPreview: reply.slice(0, 200) });
  void citedCourses;
  void citedSkills;
  return reply.slice(0, 8000);
}

async function callGemini(apiKey: string, systemPrompt: string, userPrompt: string, history: { role: string; content: string }[]): Promise<string | null> {
  const formattedHistory = history.slice(-6).map(h => ({
    role: h.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: h.content }]
  }));
  while (formattedHistory.length && formattedHistory[0].role !== 'user') {
    formattedHistory.shift();
  }
  const merged: typeof formattedHistory = [];
  for (const turn of formattedHistory) {
    const last = merged[merged.length - 1];
    if (last && last.role === turn.role) {
      last.parts[0].text += `\n${turn.parts[0].text}`;
    } else {
      merged.push(turn);
    }
  }

  const generationConfig = {
    temperature: 0.35,
    maxOutputTokens: 1024,
    responseMimeType: 'application/json'
  };

  for (const modelName of GEMINI_MODELS) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: systemPrompt,
        generationConfig: generationConfig as any
      });
      const chat = model.startChat({ history: merged });
      const result = await Promise.race([
        chat.sendMessage(userPrompt),
        new Promise((_, reject) => setTimeout(() => reject(new Error('gemini-timeout')), 18000))
      ]) as any;
      const text = result?.response?.text?.() || '';
      if (text && text.trim()) return text;
    } catch (sdkErr: any) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 18000);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            generationConfig,
            contents: [
              ...merged,
              { role: 'user', parts: [{ text: userPrompt }] }
            ]
          })
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && String(text).trim()) return String(text);
      } catch {
        continue;
      }
    }
  }
  return null;
}

export function buildDeterministicReply(
  message: string,
  intent: Intent,
  snapshot: Record<string, any>,
  catalog: { courses: any[]; projects: any[]; skills: any[] },
  whatIf: any | null,
  kb: KnowledgeBase
): string {
  const name = snapshot.learner_name || 'there';
  const goal = snapshot.career_goal_title || 'your career goal';
  const readiness = snapshot.readiness_score_pct ?? 'unavailable';
  const next = snapshot.next_best_action?.title;
  const milestone = snapshot.current_milestone?.name;

  if (intent === 'greeting') {
    return `Hi ${name} — your Ampora readiness for **${goal}** is **${readiness}%**. ${
      next ? `The next best action already computed for you is **${next}**.` : 'Complete onboarding so Ampora can compute a next best action.'
    } Ask about courses, a locked skill, or an alternate career path.`;
  }

  if (intent === 'prerequisites') {
    const queried = snapshot.queried_skill_gates || [];
    const locked = queried.length ? queried : (snapshot.locked_skills || []);
    if (!locked.length) {
      return `Based on your current Ampora roadmap, no milestones are marked LOCKED. ${
        next ? `Your computed next step is **${next}**.` : 'Prerequisite data for other skills is not in your roadmap.'
      }`;
    }
    const lines = locked.slice(0, 5).map((s: any) => {
      if (s.prerequisites_met) {
        return `• **${s.name}** — prerequisites are met (your proficiency ${s.proficiency_pct ?? 'n/a'}%). If it still looks locked, that status comes from your roadmap engine, not a new calculation.`;
      }
      const miss = (s.missing_prerequisites || [])
        .map((p: any) => `${p.name} (${p.proficiency_pct}%)`)
        .join(', ');
      return `• **${s.name}** — waiting on: ${miss || 'prerequisite records not available'}`;
    });
    return `Ampora unlocks skills only after prerequisites reach the proficiency threshold.\n\n${lines.join('\n')}\n\n${
      next ? `Computed next action: **${next}**.` : ''
    }`;
  }

  if (intent === 'recommendation') {
    if (!catalog.courses.length) {
      return `I don't have catalog matches in Ampora for that request. Your computed next action is ${next ? `**${next}**` : 'unavailable until a roadmap exists'}.`;
    }

    const gap = snapshot.missing_skills?.[0]?.name || snapshot.improving_skills?.[0]?.name || 'your current milestone';
    const milestone = snapshot.current_milestone?.name || 'your current milestone';
    const first = catalog.courses[0];
    const why = (first?.reasons || []).slice(0, 2).join('; ') || 'it matches your current readiness and learning preference';

    return `The strongest next step for **${goal}** is **[${first.title}](${first.url})** because you are at **${readiness}% readiness** and are currently working toward **${milestone}**. You still need to close the gap around **${gap}**, and this course is the best fit for that exact stage of your roadmap. ${why ? `Ampora ranks it highly because ${why}.` : ''}`;
  }

  if (intent === 'what_if') {
    if (!whatIf) {
      const goals = 'Ask using a career title that exists in Ampora (see What-If Simulator).';
      return `I can only simulate careers that exist in the Ampora catalog. ${goals} Your current readiness for **${goal}** is **${readiness}%**.`;
    }
    return `What-If is computed from your saved skills, not estimated.\n\n• Current: **${whatIf.current_goal_title}** at **${whatIf.current_readiness_score}%**\n• Alternate: **${whatIf.alternate_goal_title}** at **${whatIf.alternate_readiness_score}%**\n• Transferable: ${whatIf.transferable_skills.join(', ') || 'none listed'}\n• New skills: ${whatIf.new_skills_required.join(', ') || 'none listed'}\n\nThis does not change your active roadmap.`;
  }

  if (intent === 'pacing') {
    const hours = snapshot.available_hours_per_day;
    const days = snapshot.estimated_days_to_complete;
    if (hours == null) {
      return `Study-time preference is not available in your Ampora profile yet. Set daily hours in the roadmap pacing control to get a computed estimate.`;
    }
    const asked = message.match(/(\d+(?:\.\d+)?)\s*hour/i);
    let hypo = '';
    if (asked && days != null && hours > 0) {
      const remainingHours = days * hours;
      const newPace = Math.max(0.5, Number(asked[1]));
      const newDays = Math.round(remainingHours / newPace);
      hypo = ` If you later set pacing to ${newPace}h/day in the roadmap (chat cannot change stored pace), the same remaining work would be about **${newDays} days**.`;
    }
    return `Ampora already computed pacing from **${hours} hour(s)/day**. Remaining path estimate: **${days ?? 'unavailable'} days**. Next computed action: ${next ? `**${next}**` : 'unavailable'}.${hypo}`;
  }

  if (intent === 'assessment') {
    const scores = snapshot.assessment_scores || [];
    if (!scores.length) {
      return `No assessment scores are stored for you yet. ${next ? `The computed next step is **${next}**.` : ''}`;
    }
    const lines = scores.slice(-5).map((a: any) => `• ${a.skill_name}: ${a.score}% (${a.passed ? 'passed' : 'not passed'})`);
    return `Your stored Ampora assessment results:\n\n${lines.join('\n')}\n\n${next ? `Computed next action: **${next}**.` : ''}`;
  }

  if (intent === 'project') {
    if (!catalog.projects.length) {
      return `No matching capstone projects were found in the Ampora catalog for that query. Current milestone: ${milestone || 'unavailable'}.`;
    }
    const p = catalog.projects[0];
    return `From the Ampora catalog: **${p.title}** (${p.difficulty}, ~${p.estimated_hours}h).\n${p.description}\nDeliverables: ${(p.deliverables || []).join(', ') || 'not listed'}.`;
  }

  if (intent === 'concept') {
    const q = message.toLowerCase();
    const roleQuestion = /\b(role|responsibilities|what does a|what is the role of|day[- ]to[- ]day)\b/.test(q);
    const codeQuestion = /\b(code|example|snippet|python\s+code|implement)\b/.test(q);
    const goalMatch = matchCareerGoal(message, kb);
    const skillMatch = matchSkillByQuery(message, kb) || catalog.skills[0] || null;
    const courseMatch = skillMatch
      ? (catalog.courses.find((c: any) => c.skill_id === skillMatch.id) || kb.courses.find((c: any) => c.skill_id === skillMatch.id) || null)
      : null;

    if (roleQuestion && goalMatch) {
      const roleSummary = goalMatch.description || `${goalMatch.title} focuses on data analysis, experimentation, and product decisions.`;
      const requiredSkillNames = (goalMatch.required_skills || []).slice(0, 4).map((r: any) => skillName(kb, r.skill_id));
      return `A **${goalMatch.title}** is responsible for **${roleSummary.toLowerCase()}**. In practice, the role usually blends **${requiredSkillNames.join(', ')}** with business communication, analysis, and experimentation.`;
    }

    if (skillMatch && !(roleQuestion && goalMatch && skillMatch.name.toLowerCase().includes('pipeline'))) {
      const skillDescription = (skillMatch.description || '').trim();
      const conceptText = skillDescription.length > 20
        ? skillDescription
        : `${skillMatch.name} is a core concept in the ${goal || 'career path'} roadmap.`;
      const courseLine = courseMatch && courseMatch.url && !roleQuestion
        ? ` For a supporting reference, see **[${courseMatch.title}](${courseMatch.url})**.`
        : '';
      const codeBlock = codeQuestion && /backprop|gradient|neural/.test(q)
        ? `\n\n\`\`\`python\n# Simple backpropagation idea\nimport numpy as np\n\n# y = w * x + b\nw = np.array([0.5], dtype=float)\nX = np.array([2.0], dtype=float)\ny = 1.0\n\n# forward\npred = X * w[0]\nerror = pred - y\n\n# derivative of loss w.r.t. weight\n# dL/dw = 2 * (pred - y) * x\nlearning_rate = 0.1\nstep = 2 * error * X[0] * learning_rate\nw -= step\nprint('updated weight:', w)\n\`\`\``
        : '';
      return `${skillMatch.name}: ${conceptText}${courseLine}${codeBlock}`;
    }

    return 'I can explain that concept, but I could not match it to a role or skill in the Ampora catalog for this learner.';
  }

  if (intent === 'readiness') {
    const mainGap = snapshot.missing_skills?.[0]?.name || snapshot.improving_skills?.[0]?.name || 'key roadmap skills';
    const currentGoal = snapshot.career_goal_title || goal;
    const explanation = snapshot.missing_skills?.length || snapshot.improving_skills?.length
      ? `Your readiness is **${readiness}%** because you still have gaps in **${mainGap}** and a few skills are below the target required for **${currentGoal}**.`
      : `Your readiness is **${readiness}%** based on the skills you’ve verified against **${currentGoal}**.`;
    return `${explanation} ${next ? `Your current next step is **${next}**, which is the best place to improve it.` : 'No next step is available yet in your current roadmap.'}`;
  }

  if (intent === 'next_action') {
    return `Ampora's computed next best action is **${next || 'unavailable'}**${
      milestone ? ` (current milestone: **${milestone}**)` : ''
    }. Career readiness is **${readiness}%** toward **${goal}**.`;
  }

  const courseHint = catalog.courses[0]
    ? `Related catalog item: [${catalog.courses[0].title}](${catalog.courses[0].url}).`
    : 'No matching catalog course was retrieved for this question.';
  return `${name}, I'm your Ampora mentor for **${goal}** (readiness **${readiness}%**). ${
    next ? `Computed next action: **${next}**.` : ''
  }\n\n${courseHint}\nIf you want a concept explained, ask specifically — I'll stay within your skills, scores, and catalog data.`;
}

export async function generateCoachReply(
  user: CoachUser,
  message: string,
  explicitKey: string | undefined,
  kb: KnowledgeBase,
  engines: CoachEngines,
  envGeminiKey: string
): Promise<string> {
  const trimmed = String(message || '').trim();
  if (!trimmed) {
    return 'Send a question about your roadmap, skills, assessments, or the course catalog.';
  }

  const snapshot = buildLearnerSnapshot(user, kb, engines);
  const intent = classifyIntent(trimmed);
  console.log('[AI Coach Debug] classifyIntent:', { intent });
  const catalog = retrieveCatalog(trimmed, intent, snapshot, kb, engines, user);
  const altGoal = intent === 'what_if' ? matchAlternateGoal(trimmed, kb, user.profile?.careerGoalId) : null;
  const whatIf = altGoal ? buildWhatIfAnalysis(user, altGoal.id, kb, engines) : null;
  const profs = userProficiencies(user);
  snapshot.queried_skill_gates = mentionedSkillsFromQuery(trimmed, kb).map((s: any) => {
    const [met, missing] = engines.arePrerequisitesMet(s.id, profs);
    const prof = profs[s.id] || 0;
    return {
      skill_id: s.id,
      name: s.name,
      proficiency_pct: Math.round(prof * 100),
      prerequisites_met: met,
      missing_prerequisites: missing.map(id => ({
        id,
        name: skillName(kb, id),
        proficiency_pct: Math.round((profs[id] || 0) * 100)
      }))
    };
  });

  const key = cacheKey(user, trimmed, snapshot, intent);
  const cached = replyCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.reply;
  }

  const conceptGrounding = intent === 'concept' ? buildConceptGroundingContext(trimmed, catalog, kb) : null;
  const fallback = buildDeterministicReply(trimmed, intent, snapshot, catalog, whatIf, kb);
  const apiKey = (explicitKey || user.geminiApiKey || envGeminiKey || '').trim();
  const skipGemini = shouldSkipGemini(intent, trimmed);
  const geminiKeyLoaded = Boolean(explicitKey || user.geminiApiKey || envGeminiKey);

  console.log('[AI Coach Debug] env:', {
    geminiKeyLoaded,
    intent
  });

  if (skipGemini) {
    replyCache.set(key, { reply: fallback, at: Date.now() });
    return fallback;
  }

  if (!apiKey) {
    replyCache.set(key, { reply: fallback, at: Date.now() });
    return fallback;
  }

  if (inFlight.has(key)) {
    return inFlight.get(key)!;
  }

  const work = (async () => {
    const facts = {
      intent,
      learner: {
        name: snapshot.learner_name,
        career_goal: snapshot.career_goal_title,
        custom_goal: snapshot.custom_goal,
        previous_experience: snapshot.previous_experience,
        interests: snapshot.interests,
        learning_preference: snapshot.learning_preference,
        available_hours_per_day: snapshot.available_hours_per_day,
        readiness_score_pct: snapshot.readiness_score_pct,
        estimated_days_to_complete: snapshot.estimated_days_to_complete,
        pace_hours_per_day: snapshot.pace_hours_per_day,
        current_milestone: snapshot.current_milestone || null,
        study_time_available: snapshot.available_hours_per_day ?? null
      },
      completed_skills: snapshot.completed_skills,
      improving_skills: snapshot.improving_skills,
      missing_skills: snapshot.missing_skills,
      locked_skills: snapshot.locked_skills,
      prerequisite_blockers: (snapshot.queried_skill_gates || snapshot.locked_skills || []).map((s: any) => ({
        skill_id: s.skill_id,
        name: s.name,
        prerequisites_met: s.prerequisites_met,
        missing_prerequisites: s.missing_prerequisites || []
      })),
      assessment_scores: snapshot.assessment_scores,
      course_progress: snapshot.course_progress,
      current_milestone: snapshot.current_milestone || null,
      DETERMINISTIC_NEXT_ACTION: snapshot.next_best_action,
      DETERMINISTIC_PREREQUISITES: snapshot.queried_skill_gates?.length
        ? snapshot.queried_skill_gates
        : snapshot.locked_skills,
      DETERMINISTIC_RECOMMENDATIONS: catalog.courses.slice(0, 5).map(compactCourse),
      DETERMINISTIC_WHAT_IF: whatIf
        ? {
            current_goal_title: whatIf.current_goal_title,
            current_readiness_score: whatIf.current_readiness_score,
            alternate_goal_title: whatIf.alternate_goal_title,
            alternate_readiness_score: whatIf.alternate_readiness_score,
            transferable_skills: whatIf.transferable_skills,
            new_skills_required: whatIf.new_skills_required,
            projected: whatIf.projected_roadmap_items.map((i: any) => ({
              skill_name: i.skill_name,
              status: i.status,
              reason: i.reason
            }))
          }
        : null,
      available_career_goals: intent === 'what_if'
        ? kb.careerGoals.map((g: any) => ({ id: g.id, title: g.title }))
        : undefined
    };

    const retrieved = {
      courses: catalog.courses.map(compactCourse),
      projects: catalog.projects.map(compactProject),
      skills: catalog.skills.map((s: any) => ({ id: s.id, name: s.name, category: s.category, description: s.description }))
    };

    const userPrompt = `APPLICATION FACTS:\n${JSON.stringify(facts)}\n\nRETRIEVED CATALOG:\n${JSON.stringify(retrieved)}\n\nCONCEPT_GROUNDING:\n${JSON.stringify(conceptGrounding || null)}\n\nLEARNER MESSAGE:\n${trimmed}`;

    const history = (user.chatHistory || []).slice(-6);
    try {
      console.log('[AI Coach Debug] callGemini executes:', true);
      const raw = await callGemini(apiKey, SYSTEM_PROMPT, userPrompt, history);
      console.log('[AI Coach Debug] Gemini response received:', Boolean(raw));
      if (!raw) {
        return fallback;
      }
      const parsed = extractJson(raw);
      const validated = validateGeminiPayload(parsed, kb, facts);
      console.log('[AI Coach Debug] validation result:', Boolean(validated));
      if (validated) {
        return validated;
      }
      const plain = raw.replace(/```json|```/g, '').trim();
      if (plain && !plain.startsWith('{')) {
        return plain.slice(0, 8000);
      }
      return fallback;
    } catch (err) {
      console.warn('Gemini coach error, using deterministic fallback:', err);
      return fallback;
    }
  })();

  inFlight.set(key, work);
  try {
    const reply = await work;
    replyCache.set(key, { reply, at: Date.now() });
    return reply;
  } finally {
    inFlight.delete(key);
  }
}
