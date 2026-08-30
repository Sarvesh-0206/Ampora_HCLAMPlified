import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { generateCoachReply, buildWhatIfAnalysis, type CoachUser } from './geminiCoach';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.SECRET_KEY || 'hackathon-super-secret-jwt-key-2026-xyz-secure';
let GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

app.use(cors());
app.use(express.json());

// ---------------- LOAD KNOWLEDGE BASE DATA ---------------- //
const DATA_DIR = path.join(__dirname, 'data');

const loadJson = (filename: string) => {
  const filePath = path.join(DATA_DIR, filename);
  if (fs.existsSync(filePath)) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (e) {
      console.error(`Error loading ${filename}:`, e);
    }
  }
  return [];
};

let skillsData = loadJson('skills.json');
let careerGoalsData = loadJson('career_goals.json');
let coursesData = loadJson('courses.json');
let projectsData = loadJson('projects.json');
let assessmentsData = loadJson('assessments.json');
let prerequisitesData = loadJson('prerequisites.json');

// Build prerequisite map
const prereqMap: Record<string, string[]> = {};
prerequisitesData.forEach((item: any) => {
  prereqMap[item.skill_id] = item.prerequisites || [];
});

// ---------------- PERSISTENT USERS DATABASE ---------------- //
interface UserState {
  id: string;
  email: string;
  fullName: string;
  streakDays: number;
  photoUrl?: string;
  authProvider?: 'google' | 'email' | 'demo';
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
  feedbacks: any[];
}

const USERS_STORE_FILE = path.join(DATA_DIR, 'users_store.json');
let usersDb: Record<string, UserState> = {};

const loadUsersDb = () => {
  if (fs.existsSync(USERS_STORE_FILE)) {
    try {
      usersDb = JSON.parse(fs.readFileSync(USERS_STORE_FILE, 'utf-8'));
    } catch (e) {
      console.error('Error reading users_store.json:', e);
      usersDb = {};
    }
  }
};

const saveUsersDb = () => {
  try {
    fs.writeFileSync(USERS_STORE_FILE, JSON.stringify(usersDb, null, 2), 'utf-8');
  } catch (e) {
    console.error('Failed to save users_store.json:', e);
  }
};

loadUsersDb();

// ---------------- ALGORITHMIC ENGINES ---------------- //

function arePrerequisitesMet(skillId: string, userProficiencies: Record<string, number>, threshold = 0.65): [boolean, string[]] {
  const prereqs = prereqMap[skillId] || [];
  if (!prereqs.length) return [true, []];
  const missing: string[] = [];
  for (const p of prereqs) {
    const prof = userProficiencies[p] || 0.0;
    if (prof < threshold) {
      missing.push(p);
    }
  }
  return [missing.length === 0, missing];
}

function topologicalSort(skillIds: string[]): string[] {
  const skillSet = new Set(skillIds);
  const inDegree: Record<string, number> = {};
  const adjList: Record<string, string[]> = {};

  skillIds.forEach(s => {
    inDegree[s] = 0;
    adjList[s] = [];
  });

  skillIds.forEach(s => {
    const prereqs = prereqMap[s] || [];
    prereqs.forEach(p => {
      if (skillSet.has(p)) {
        adjList[p].push(s);
        inDegree[s] = (inDegree[s] || 0) + 1;
      }
    });
  });

  const queue = skillIds.filter(s => inDegree[s] === 0);
  const sorted: string[] = [];

  while (queue.length > 0) {
    const node = queue.shift()!;
    sorted.push(node);
    (adjList[node] || []).forEach(neighbor => {
      inDegree[neighbor]--;
      if (inDegree[neighbor] === 0) {
        queue.push(neighbor);
      }
    });
  }

  skillIds.forEach(s => {
    if (!sorted.includes(s)) sorted.push(s);
  });

  return sorted;
}

function calculateReadinessScore(requiredSkills: any[], userProficiencies: Record<string, number>): number {
  if (!requiredSkills || !requiredSkills.length) return 0.0;
  let totalWeight = 0.0;
  let weightedSum = 0.0;

  requiredSkills.forEach(req => {
    const minProf = req.min_proficiency || 0.70;
    const weight = req.weight || 0.10;
    const userProf = userProficiencies[req.skill_id] || 0.0;
    const ratio = Math.min(1.0, userProf / minProf);
    weightedSum += ratio * weight;
    totalWeight += weight;
  });

  if (totalWeight === 0) return 0.0;
  return Math.round((weightedSum / totalWeight) * 1000) / 10;
}

function rankCourses(courses: any[], userSkills: Record<string, number>, goal: any, userPreference = 'Mixed') {
  const scored = courses.map(course => {
    const currentProf = userSkills[course.skill_id] || 0.0;

    let sGoal = 0.20;
    if (goal) {
      const isGoalTagged = (course.career_goals || []).includes(goal.id);
      const isRequiredSkill = (goal.required_skills || []).some((r: any) => r.skill_id === course.skill_id);
      const isRecommendedSkill = (goal.recommended_skills || []).some((r: any) => r.skill_id === course.skill_id);

      if (isGoalTagged && isRequiredSkill) sGoal = 1.0;
      else if (isRequiredSkill) sGoal = 0.95;
      else if (isGoalTagged) sGoal = 0.85;
      else if (isRecommendedSkill) sGoal = 0.70;
      else sGoal = 0.15;
    }

    let sGap = 0.30;
    const gap = 0.75 - currentProf;
    if (gap > 0.40) sGap = 1.0;
    else if (gap > 0.15) sGap = 0.75;
    else if (gap <= 0) sGap = 0.10;

    const [isMet, missing] = arePrerequisitesMet(course.skill_id, userSkills);
    const sPrereq = isMet ? 1.0 : Math.max(0.0, 1.0 - 0.4 * missing.length);

    const diff = (course.difficulty || 'Beginner').toLowerCase();
    let sDiff = 0.5;
    if (currentProf < 0.35) sDiff = diff === 'beginner' ? 1.0 : (diff === 'intermediate' ? 0.5 : 0.1);
    else if (currentProf < 0.70) sDiff = diff === 'intermediate' ? 1.0 : (diff === 'beginner' ? 0.7 : 0.4);
    else sDiff = diff === 'advanced' ? 1.0 : (diff === 'intermediate' ? 0.6 : 0.2);

    let sPref = 0.6;
    if (userPreference.toLowerCase() === 'mixed') sPref = 0.9;
    else if ((course.learning_type || '').toLowerCase().includes(userPreference.toLowerCase())) sPref = 1.0;

    const totalScore = 0.30 * sGoal + 0.25 * sGap + 0.20 * sPrereq + 0.15 * sDiff + 0.10 * sPref;

    const reasons: string[] = [];
    if (sGoal >= 0.85) reasons.push(`Direct requirement for ${goal ? goal.title : 'Target Career'}`);
    if (sGap >= 0.75) reasons.push(`Closes active skill gap (${Math.round(currentProf * 100)}% current proficiency)`);
    if (isMet) reasons.push('All prerequisites satisfied');
    else if (missing.length) reasons.push(`Prerequisites pending: ${missing.join(', ')}`);
    if (sDiff >= 0.8) reasons.push(`Difficulty '${course.difficulty}' aligns with your current level`);
    reasons.push('100% Free & Self-Paced (No Registration Deadline)');

    return {
      ...course,
      recommendation_score: Math.round(totalScore * 1000) / 10,
      reasons,
      breakdown: {
        goal_relevance: Math.round(sGoal * 100),
        skill_gap_match: Math.round(sGap * 100),
        prerequisite_match: Math.round(sPrereq * 100),
        difficulty_match: Math.round(sDiff * 100),
        preference_match: Math.round(sPref * 100)
      },
      unmet_prerequisites: missing
    };
  });

  return scored.sort((a, b) => b.recommendation_score - a.recommendation_score);
}

function semanticSearch(items: any[], query: string, searchFields: string[]) {
  const qTokens = query.toLowerCase().split(/\W+/).filter(t => t.length > 1);
  if (!qTokens.length) return items;

  const scored = items.map(item => {
    const text = searchFields.map(f => (item[f] || '')).join(' ').toLowerCase();
    let score = 0;
    qTokens.forEach(token => {
      if (text.includes(token)) score += 1;
    });
    return { item, matchScore: Math.min(100, Math.round((score / qTokens.length) * 100)) };
  });

  return scored.filter(s => s.matchScore > 0).sort((a, b) => b.matchScore - a.matchScore).map(s => ({ ...s.item, match_score: s.matchScore }));
}

// ---------------- GEMINI AI COACH ---------------- //
function coachKnowledge() {
  return {
    skills: skillsData,
    careerGoals: careerGoalsData,
    courses: coursesData,
    projects: projectsData,
    assessments: assessmentsData,
    prereqMap
  };
}

function coachEngines() {
  return {
    arePrerequisitesMet,
    topologicalSort,
    calculateReadinessScore,
    rankCourses,
    formatRoadmapResponse
  };
}

async function generateAIResponse(user: UserState, userMessage: string, explicitKey?: string): Promise<string> {
  return generateCoachReply(
    user as CoachUser,
    userMessage,
    explicitKey,
    coachKnowledge(),
    coachEngines(),
    GEMINI_API_KEY
  );
}

// ---------------- AUTH MIDDLEWARE ---------------- //

function authenticateUser(req: Request, res: Response, next: any) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      const decoded: any = jwt.verify(token, SECRET_KEY);
      const user = usersDb[decoded.sub];
      if (user) {
        (req as any).user = user;
        return next();
      }
    } catch (e) {
      // invalid token
    }
  }

  // If no auth token, pick the first user or create a guest user
  const firstUser = Object.values(usersDb)[0];
  if (firstUser) {
    (req as any).user = firstUser;
    return next();
  }

  res.status(401).json({ detail: 'Unauthorized. Please sign in.' });
}

// ---------------- API ROUTES ---------------- //

// Save Gemini API Key
app.post('/api/user/gemini-key', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const { gemini_api_key } = req.body;
  if (gemini_api_key !== undefined) {
    user.geminiApiKey = gemini_api_key;
    if (!GEMINI_API_KEY && gemini_api_key) {
      GEMINI_API_KEY = gemini_api_key;
    }
    saveUsersDb();
  }
  res.json({ status: 'success', has_key: !!user.geminiApiKey });
});

// Google Sign-In Endpoint
app.post('/api/auth/google', (req, res) => {
  const { email, full_name, photoUrl, idToken } = req.body;
  if (!email) {
    return res.status(400).json({ detail: 'Email is required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  let user = Object.values(usersDb).find(u => u.email.toLowerCase() === normalizedEmail);
  if (!user) {
    const userId = `user-google-${Date.now()}`;
    user = {
      id: userId,
      email: normalizedEmail,
      fullName: full_name || email.split('@')[0],
      photoUrl,
      streakDays: 1,
      authProvider: 'google',
      profile: null,
      skills: {},
      activeRoadmap: null,
      assessmentResults: [],
      chatHistory: [],
      feedbacks: []
    };
    usersDb[userId] = user;
  } else {
    if (full_name) user.fullName = full_name;
    if (photoUrl) user.photoUrl = photoUrl;
  }

  saveUsersDb();

  const token = jwt.sign({ sub: user.id, email: user.email }, SECRET_KEY, { expiresIn: '7d' });
  res.json({
    access_token: token,
    token_type: 'bearer',
    user_id: user.id,
    email: user.email,
    full_name: user.fullName,
    photo_url: user.photoUrl,
    has_profile: !!(user.profile && user.profile.careerGoalId)
  });
});

// Register Endpoint (Seamless signup/signin)
app.post('/api/auth/register', (req, res) => {
  const { email, full_name } = req.body;
  if (!email) return res.status(400).json({ detail: 'Email is required' });

  const normalizedEmail = email.trim().toLowerCase();
  let user = Object.values(usersDb).find(u => u.email.toLowerCase() === normalizedEmail);
  
  if (user) {
    // Account already exists: update name if provided and sign them in seamlessly
    if (full_name) user.fullName = full_name;
    saveUsersDb();
    const token = jwt.sign({ sub: user.id, email: user.email }, SECRET_KEY, { expiresIn: '7d' });
    return res.json({
      access_token: token,
      token_type: 'bearer',
      user_id: user.id,
      email: user.email,
      full_name: user.fullName,
      has_profile: !!(user.profile && user.profile.careerGoalId)
    });
  }

  const userId = `user-${Date.now()}`;
  const newUser: UserState = {
    id: userId,
    email: normalizedEmail,
    fullName: full_name || email.split('@')[0],
    streakDays: 1,
    authProvider: 'email',
    profile: null,
    skills: {},
    activeRoadmap: null,
    assessmentResults: [],
    chatHistory: [],
    feedbacks: []
  };
  usersDb[userId] = newUser;
  saveUsersDb();

  const token = jwt.sign({ sub: userId, email: normalizedEmail }, SECRET_KEY, { expiresIn: '7d' });
  res.json({
    access_token: token,
    token_type: 'bearer',
    user_id: userId,
    email: normalizedEmail,
    full_name: newUser.fullName,
    has_profile: false
  });
});

// Login Endpoint
app.post('/api/auth/login', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ detail: 'Email is required' });

  const normalizedEmail = email.trim().toLowerCase();
  let user = Object.values(usersDb).find(u => u.email.toLowerCase() === normalizedEmail);
  if (!user) {
    const userId = `user-${Date.now()}`;
    user = {
      id: userId,
      email: normalizedEmail,
      fullName: email.split('@')[0],
      streakDays: 1,
      authProvider: 'email',
      profile: null,
      skills: {},
      activeRoadmap: null,
      assessmentResults: [],
      chatHistory: [],
      feedbacks: []
    };
    usersDb[userId] = user;
    saveUsersDb();
  }

  const token = jwt.sign({ sub: user.id, email: user.email }, SECRET_KEY, { expiresIn: '7d' });
  res.json({
    access_token: token,
    token_type: 'bearer',
    user_id: user.id,
    email: user.email,
    full_name: user.fullName,
    has_profile: !!(user.profile && user.profile.careerGoalId)
  });
});

// Career Goals & Skills
app.get('/api/career-goals', (req, res) => res.json(careerGoalsData));
app.get('/api/skills', (req, res) => res.json(skillsData));

// Profile & Onboarding
app.get('/api/profile', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const goal = careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);
  res.json({
    user_id: user.id,
    email: user.email,
    full_name: user.fullName,
    streak_days: user.streakDays,
    photo_url: user.photoUrl,
    has_gemini_key: !!user.geminiApiKey,
    career_goal_id: user.profile?.careerGoalId || null,
    career_goal_title: goal?.title || null,
    custom_goal: user.profile?.customGoal || null,
    previous_experience: user.profile?.previousExperience || null,
    interests: user.profile?.interests || [],
    learning_preference: user.profile?.learningPreference || 'Mixed',
    available_hours_per_day: user.profile?.availableHoursPerDay || 2.0,
    readiness_score: user.profile?.readinessScore || 0.0
  });
});

app.post('/api/onboarding', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const { career_goal_id, custom_goal, skills, previous_experience, interests, learning_preference, available_hours_per_day } = req.body;

  const profMap: Record<string, number> = {
    beginner: 0.25,
    intermediate: 0.50,
    advanced: 0.75,
    expert: 1.00
  };

  const userSkills: Record<string, { proficiency: number; verified: boolean }> = {};
  (skills || []).forEach((s: any) => {
    userSkills[s.skill_id] = {
      proficiency: profMap[(s.proficiency_level || 'beginner').toLowerCase()] || 0.25,
      verified: false
    };
  });

  const goal = careerGoalsData.find((g: any) => g.id === career_goal_id);
  const userProficiencies: Record<string, number> = {};
  Object.keys(userSkills).forEach(k => userProficiencies[k] = userSkills[k].proficiency);

  const readinessScore = calculateReadinessScore(goal?.required_skills || [], userProficiencies);

  user.profile = {
    careerGoalId: career_goal_id,
    customGoal: custom_goal || '',
    previousExperience: previous_experience || '',
    interests: interests || [],
    learningPreference: learning_preference || 'Mixed',
    availableHoursPerDay: available_hours_per_day || 2.0,
    readinessScore
  };
  user.skills = userSkills;

  const requiredIds = (goal?.required_skills || []).map((r: any) => r.skill_id);
  const orderedSkills = topologicalSort(requiredIds);

  let hasSetCurrent = false;
  let totalHours = 0;
  const roadmapItems = orderedSkills.map((skillId, index) => {
    const prof = userProficiencies[skillId] || 0.0;
    const skillObj = skillsData.find((s: any) => s.id === skillId);
    const skillCourses = coursesData.filter((c: any) => c.skill_id === skillId);
    const bestCourse = skillCourses[0] || null;
    const matchedProject = projectsData.find((p: any) => p.skill_id === skillId) || null;
    const matchedAssessment = assessmentsData.find((a: any) => a.skill_id === skillId) || null;

    const [prereqsMet, missing] = arePrerequisitesMet(skillId, userProficiencies);
    let status = 'LOCKED';
    let reason = '';

    if (prof >= 0.70) {
      status = 'COMPLETED';
      reason = `Mastered with ${Math.round(prof * 100)}% proficiency.`;
    } else if (prereqsMet) {
      if (!hasSetCurrent) {
        status = 'CURRENT';
        hasSetCurrent = true;
        reason = `Active focus milestone. Addresses ${Math.round((0.75 - prof) * 100)}% gap.`;
      } else {
        status = 'UNLOCKED';
        reason = 'Prerequisites satisfied. Ready to start.';
      }
    } else {
      status = 'LOCKED';
      reason = `Locked. Complete prerequisites: ${missing.join(', ')}.`;
    }

    const estHours = bestCourse?.duration_hours || 20.0;
    totalHours += estHours;

    return {
      id: `item-${skillId}`,
      skill_id: skillId,
      skill_name: skillObj?.name || skillId,
      category: skillObj?.category || 'General',
      title: bestCourse?.title || `${skillObj?.name || skillId} Mastery`,
      description: bestCourse?.description || `Comprehensive module for ${skillObj?.name || skillId}.`,
      order_index: index,
      status,
      reason,
      estimated_hours: estHours,
      course: bestCourse,
      project: matchedProject,
      assessment: matchedAssessment ? { id: matchedAssessment.id, title: matchedAssessment.title, passing_score: matchedAssessment.passing_score, question_count: matchedAssessment.questions?.length || 5 } : null,
      prerequisites: prereqMap[skillId] || []
    };
  });

  user.activeRoadmap = {
    id: `roadmap-${Date.now()}`,
    careerGoalId: career_goal_id,
    totalEstimatedHours: totalHours,
    paceHoursPerDay: available_hours_per_day || 2.0,
    items: roadmapItems
  };

  saveUsersDb();
  res.json(formatRoadmapResponse(user));
});

// Skill Gaps
app.get('/api/skills/gaps', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const goal = careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);
  if (!goal) return res.status(400).json({ detail: 'No career goal selected' });

  const userProficiencies: Record<string, number> = {};
  Object.keys(user.skills).forEach(k => userProficiencies[k] = user.skills[k].proficiency);

  const strongSkills: any[] = [];
  const improvingSkills: any[] = [];
  const criticalGaps: any[] = [];

  (goal.required_skills || []).forEach((reqItem: any) => {
    const sId = reqItem.skill_id;
    const minReq = reqItem.min_proficiency || 0.70;
    const prof = userProficiencies[sId] || 0.0;
    const skillObj = skillsData.find((s: any) => s.id === sId);
    const gap = Math.max(0, minReq - prof);

    const item = {
      skill_id: sId,
      skill_name: skillObj?.name || sId,
      category: skillObj?.category || 'General',
      user_proficiency: prof,
      required_proficiency: minReq,
      gap: Math.round(gap * 100) / 100,
      status: prof >= minReq ? 'STRONG' : (prof >= 0.35 ? 'IMPROVING' : 'CRITICAL_GAP'),
      weight: reqItem.weight || 0.10
    };

    if (item.status === 'STRONG') strongSkills.push(item);
    else if (item.status === 'IMPROVING') improvingSkills.push(item);
    else criticalGaps.push(item);
  });

  res.json({
    goal_id: goal.id,
    goal_title: goal.title,
    readiness_score: user.profile?.readinessScore || 0.0,
    strong_skills: strongSkills,
    improving_skills: improvingSkills,
    critical_gaps: criticalGaps
  });
});

// Roadmap Formatter
function formatRoadmapResponse(user: UserState) {
  const roadmap = user.activeRoadmap;
  if (!roadmap) return null;
  const goal = careerGoalsData.find((g: any) => g.id === roadmap.careerGoalId);

  const completedCount = roadmap.items.filter((i: any) => i.status === 'COMPLETED').length;
  const currentItem = roadmap.items.find((i: any) => i.status === 'CURRENT');

  let nextBestAction = null;
  if (currentItem) {
    nextBestAction = {
      skill_id: currentItem.skill_id,
      skill_name: currentItem.skill_name || currentItem.skill_id,
      action_type: currentItem.assessment_id ? 'TAKE_ASSESSMENT' : 'START_COURSE',
      title: currentItem.assessment_id ? `Take ${currentItem.skill_name || currentItem.skill_id} Diagnostic Quiz` : `Study ${currentItem.title}`,
      estimated_minutes: currentItem.assessment_id ? 15 : Math.round(currentItem.estimated_hours * 60),
      reason: `Mastering this priority unlocks subsequent modules in your ${goal?.title || 'target'} track.`,
      unlock_target: 'Next Milestone',
      resource_url: currentItem.course?.url || null,
      assessment_id: currentItem.assessment_id
    };
  }

  const pace = Math.max(0.5, roadmap.paceHoursPerDay || 2.0);
  const remainingHours = roadmap.items.filter((i: any) => i.status !== 'COMPLETED').reduce((acc: number, item: any) => acc + (item.estimated_hours || 20), 0);
  const estimatedDays = Math.round(remainingHours / pace);

  return {
    id: roadmap.id,
    career_goal_id: roadmap.careerGoalId,
    career_goal_title: goal?.title || 'Custom Path',
    total_estimated_hours: roadmap.totalEstimatedHours,
    pace_hours_per_day: roadmap.paceHoursPerDay,
    estimated_days_to_complete: estimatedDays,
    completed_milestones: completedCount,
    total_milestones: roadmap.items.length,
    items: roadmap.items,
    next_best_action: nextBestAction
  };
}

app.get('/api/roadmap', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const resp = formatRoadmapResponse(user);
  if (!resp) return res.status(404).json({ detail: 'No active roadmap found.' });
  res.json(resp);
});

app.post('/api/roadmap/pacing', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const { pace_hours_per_day } = req.body;
  if (user.activeRoadmap) {
    user.activeRoadmap.paceHoursPerDay = pace_hours_per_day;
    if (user.profile) user.profile.availableHoursPerDay = pace_hours_per_day;
    saveUsersDb();
  }
  res.json(formatRoadmapResponse(user));
});

// What-If Simulator (deterministic scores/status; Gemini only explains this payload in AI Coach)
app.post('/api/roadmap/what-if', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const { alternate_goal_id } = req.body;
  const analysis = buildWhatIfAnalysis(user as CoachUser, alternate_goal_id, coachKnowledge(), coachEngines());
  if (!analysis) return res.status(404).json({ detail: 'Alternate career goal not found' });
  res.json(analysis);
});

// Courses & Projects Catalog (100% Free & Self-Paced)
app.get('/api/courses', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const { q, skill_id, difficulty, career_goal_id } = req.query;

  let list = coursesData;
  const targetGoalId = career_goal_id || user.profile?.careerGoalId;

  if (career_goal_id && career_goal_id !== 'all') {
    list = list.filter((c: any) => (c.career_goals || []).includes(career_goal_id));
  }
  if (skill_id) list = list.filter((c: any) => c.skill_id === skill_id);
  if (difficulty) list = list.filter((c: any) => c.difficulty === difficulty);

  if (q) {
    const searchResults = semanticSearch(list, String(q), ['title', 'description', 'skill_id', 'learning_type', 'source']);
    const augmented = searchResults.map((c: any) => ({
      ...c,
      user_progress: user.courseProgress?.[c.id] || { status: 'NOT_STARTED', progressPct: 0 }
    }));
    return res.json(augmented);
  }

  const userProf: Record<string, number> = {};
  Object.keys(user.skills).forEach(k => userProf[k] = user.skills[k].proficiency);
  const goal = careerGoalsData.find((g: any) => g.id === targetGoalId) || careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);

  const ranked = rankCourses(list, userProf, goal, user.profile?.learningPreference || 'Mixed');
  const augmented = ranked.map((c: any) => ({
    ...c,
    user_progress: user.courseProgress?.[c.id] || { status: 'NOT_STARTED', progressPct: 0 }
  }));
  res.json(augmented);
});

// Course Progress Tracking Endpoints
app.get('/api/courses/progress', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  res.json(user.courseProgress || {});
});

app.post('/api/courses/:id/progress', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const courseId = req.params.id;
  const { progress_pct, status } = req.body;

  const course = coursesData.find((c: any) => c.id === courseId);
  if (!course) return res.status(404).json({ detail: 'Course not found' });

  if (!user.courseProgress) user.courseProgress = {};

  const pct = Math.max(0, Math.min(100, Math.round(Number(progress_pct) || 0)));
  const finalStatus = status || (pct >= 100 ? 'COMPLETED' : pct > 0 ? 'IN_PROGRESS' : 'NOT_STARTED');

  user.courseProgress[courseId] = {
    courseId,
    status: finalStatus as any,
    progressPct: pct,
    lastStudiedAt: new Date().toISOString()
  };

  let readinessScoreChange = 0;
  let unlockedMilestones: string[] = [];

  // When progressing or completing a course, dynamically boost skill proficiency
  if (finalStatus === 'COMPLETED' || pct >= 75) {
    const currentProf = user.skills[course.skill_id]?.proficiency || 0.25;
    const targetProf = pct >= 100 ? 0.85 : 0.65;
    const newProf = Math.max(currentProf, targetProf);
    
    user.skills[course.skill_id] = {
      proficiency: newProf,
      verified: pct >= 100
    };

    // Recalculate career readiness score
    const goal = careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);
    const userProf: Record<string, number> = {};
    Object.keys(user.skills).forEach(k => userProf[k] = user.skills[k].proficiency);
    const prevReadiness = user.profile?.readinessScore || 0.0;
    const newReadiness = calculateReadinessScore(goal?.required_skills || [], userProf);
    if (user.profile) user.profile.readinessScore = newReadiness;
    readinessScoreChange = Math.round((newReadiness - prevReadiness) * 10) / 10;

    // Update active roadmap milestones
    if (user.activeRoadmap && pct >= 100) {
      user.activeRoadmap.items.forEach((item: any) => {
        if (item.skill_id === course.skill_id) {
          item.status = 'COMPLETED';
        } else if (item.status === 'LOCKED') {
          const [met] = arePrerequisitesMet(item.skill_id, userProf);
          if (met) {
            item.status = 'UNLOCKED';
            unlockedMilestones.push(item.skill_name || item.skill_id);
          }
        }
      });

      const hasCurrent = user.activeRoadmap.items.some((i: any) => i.status === 'CURRENT');
      if (!hasCurrent) {
        const nextUnlocked = user.activeRoadmap.items.find((i: any) => i.status === 'UNLOCKED');
        if (nextUnlocked) nextUnlocked.status = 'CURRENT';
      }
    }
  }

  saveUsersDb();

  res.json({
    status: 'success',
    course_id: courseId,
    course_title: course.title,
    progress: user.courseProgress[courseId],
    new_proficiency: user.skills[course.skill_id]?.proficiency || 0.25,
    readiness_score: user.profile?.readinessScore || 0.0,
    readiness_score_change: readinessScoreChange,
    unlocked_milestones: unlockedMilestones
  });
});

app.get('/api/projects', (req, res) => {
  const { q } = req.query;
  if (q) {
    return res.json(semanticSearch(projectsData, String(q), ['title', 'description', 'skill_id']));
  }
  res.json(projectsData);
});

// Assessments
app.get('/api/assessments', (req, res) => {
  res.json(assessmentsData.map((a: any) => ({
    id: a.id,
    skill_id: a.skill_id,
    title: a.title,
    description: a.description,
    passing_score: a.passing_score,
    question_count: a.questions?.length || 5
  })));
});

app.get('/api/assessments/:id', (req, res) => {
  const assessment = assessmentsData.find((a: any) => a.id === req.params.id);
  if (!assessment) return res.status(404).json({ detail: 'Assessment not found' });
  const skill = skillsData.find((s: any) => s.id === assessment.skill_id);

  const safeQuestions = (assessment.questions || []).map((q: any) => ({
    id: q.id,
    question: q.question,
    options: q.options
  }));

  res.json({
    id: assessment.id,
    skill_id: assessment.skill_id,
    skill_name: skill?.name || assessment.skill_id,
    title: assessment.title,
    description: assessment.description,
    passing_score: assessment.passing_score,
    questions: safeQuestions
  });
});

app.post('/api/assessments/:id/submit', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const assessment = assessmentsData.find((a: any) => a.id === req.params.id);
  if (!assessment) return res.status(404).json({ detail: 'Assessment not found' });

  const { answers } = req.body;
  const questions = assessment.questions || [];

  let correctCount = 0;
  const details = questions.map((q: any) => {
    const userChoice = answers[q.id];
    const isCorrect = userChoice === q.correct_index;
    if (isCorrect) correctCount++;
    return {
      question_id: q.id,
      question: q.question,
      user_answer: userChoice,
      correct_answer: q.correct_index,
      is_correct: isCorrect,
      explanation: q.explanation || ''
    };
  });

  const scorePct = Math.round((correctCount / questions.length) * 1000) / 10;
  const passed = scorePct >= assessment.passing_score;

  const prevProf = user.skills[assessment.skill_id]?.proficiency || 0.0;
  let newProf = prevProf;

  if (passed) {
    newProf = Math.max(prevProf, Math.min(1.0, 0.50 + scorePct / 200.0));
    user.skills[assessment.skill_id] = { proficiency: newProf, verified: true };
  }

  const goal = careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);
  const userProf: Record<string, number> = {};
  Object.keys(user.skills).forEach(k => userProf[k] = user.skills[k].proficiency);

  const prevReadiness = user.profile?.readinessScore || 0.0;
  const newReadiness = calculateReadinessScore(goal?.required_skills || [], userProf);
  if (user.profile) user.profile.readinessScore = newReadiness;

  const newlyUnlocked: string[] = [];
  if (user.activeRoadmap && passed) {
    user.activeRoadmap.items.forEach((item: any) => {
      if (item.skill_id === assessment.skill_id) {
        item.status = 'COMPLETED';
      } else if (item.status === 'LOCKED') {
        const [met] = arePrerequisitesMet(item.skill_id, userProf);
        if (met) {
          item.status = 'UNLOCKED';
          newlyUnlocked.push(item.skill_name || item.skill_id);
        }
      }
    });

    const hasCurrent = user.activeRoadmap.items.some((i: any) => i.status === 'CURRENT');
    if (!hasCurrent) {
      const nextUnlocked = user.activeRoadmap.items.find((i: any) => i.status === 'UNLOCKED');
      if (nextUnlocked) nextUnlocked.status = 'CURRENT';
    }
  }

  user.assessmentResults.push({
    assessment_id: assessment.id,
    skill_id: assessment.skill_id,
    score: scorePct,
    passed,
    taken_at: new Date().toISOString()
  });

  saveUsersDb();

  res.json({
    assessment_id: assessment.id,
    skill_id: assessment.skill_id,
    score: scorePct,
    passed,
    previous_proficiency: Math.round(prevProf * 100) / 100,
    new_proficiency: Math.round(newProf * 100) / 100,
    unlocked_skills: newlyUnlocked,
    recommendation: passed ? `Congratulations! You scored ${scorePct}%. Downstream milestones have been unlocked.` : `You scored ${scorePct}%. Review the core concepts and try again.`,
    readiness_score_change: Math.round((newReadiness - prevReadiness) * 10) / 10,
    new_readiness_score: newReadiness,
    details
  });
});

// AI Chatbot with Google Gemini 2.0 / 1.5 Flash
app.get('/api/chat/history', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  res.json({ messages: user.chatHistory });
});

app.post('/api/chat', authenticateUser, async (req: any, res) => {
  const user: UserState = req.user;
  const { message, gemini_api_key } = req.body;
  const text = String(message || '').trim();
  if (!text) return res.status(400).json({ detail: 'Message is required' });

  try {
    const responseContent = await generateAIResponse(user, text, gemini_api_key);

    user.chatHistory.push({
      id: `msg-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString()
    });

    const aiMsg = {
      id: `msg-${Date.now() + 1}`,
      role: 'assistant' as const,
      content: responseContent,
      timestamp: new Date().toISOString()
    };

    user.chatHistory.push(aiMsg);
    if (user.chatHistory.length > 80) {
      user.chatHistory = user.chatHistory.slice(-80);
    }
    saveUsersDb();
    res.json(aiMsg);
  } catch (err) {
    console.error('AI Coach error:', err);
    res.status(200).json({
      id: `msg-${Date.now() + 1}`,
      role: 'assistant',
      content: 'The AI Coach hit an unexpected error. Your roadmap and scores are unchanged — try again in a moment, or ask about a locked skill or next action.',
      timestamp: new Date().toISOString()
    });
  }
});

// Feedback Loop
app.post('/api/recommendations/feedback', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const { resource_id, resource_type, is_helpful, reason, comment } = req.body;
  user.feedbacks.push({
    id: `fb-${Date.now()}`,
    resource_id,
    resource_type,
    is_helpful,
    reason,
    comment,
    created_at: new Date().toISOString()
  });
  saveUsersDb();
  res.json({ status: 'success', message: 'Feedback recorded.' });
});

// Master Dashboard
app.get('/api/dashboard', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const goal = careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);

  const userProf: Record<string, number> = {};
  Object.keys(user.skills).forEach(k => userProf[k] = user.skills[k].proficiency);

  let gaps = null;
  if (goal) {
    const strong: any[] = [];
    const improving: any[] = [];
    const critical: any[] = [];

    (goal.required_skills || []).forEach((r: any) => {
      const prof = userProf[r.skill_id] || 0.0;
      const sk = skillsData.find((s: any) => s.id === r.skill_id);
      const item = {
        skill_id: r.skill_id,
        skill_name: sk?.name || r.skill_id,
        category: sk?.category || 'General',
        user_proficiency: prof,
        required_proficiency: r.min_proficiency || 0.70,
        gap: Math.max(0, (r.min_proficiency || 0.70) - prof),
        status: prof >= (r.min_proficiency || 0.70) ? 'STRONG' : (prof >= 0.35 ? 'IMPROVING' : 'CRITICAL_GAP'),
        weight: r.weight || 0.10
      };
      if (item.status === 'STRONG') strong.push(item);
      else if (item.status === 'IMPROVING') improving.push(item);
      else critical.push(item);
    });

    gaps = {
      goal_id: goal.id,
      goal_title: goal.title,
      readiness_score: user.profile?.readinessScore || 0.0,
      strong_skills: strong,
      improving_skills: improving,
      critical_gaps: critical
    };
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      full_name: user.fullName,
      photo_url: user.photoUrl,
      streak_days: user.streakDays
    },
    goal: {
      id: goal?.id || null,
      title: goal?.title || 'Custom Path',
      category: goal?.category || 'Engineering'
    },
    readiness_score: user.profile?.readinessScore || 0.0,
    completed_assessments: user.assessmentResults.filter((r: any) => r.passed).length,
    skill_gaps: gaps,
    roadmap: formatRoadmapResponse(user)
  });
});

// Serve compiled React frontend in production
const FRONTEND_DIST = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
    }
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 Ampora Server running on http://localhost:${PORT}`);
  });
}

export default app;

