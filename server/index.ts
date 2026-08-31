import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { GoogleGenerativeAI } from '@google/generative-ai';

import os from 'os';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.SECRET_KEY || 'hackathon-super-secret-jwt-key-2026-xyz-secure';
let GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

app.use(cors());
app.use(express.json());

// Serverless Path Normalization Middleware
app.use((req, res, next) => {
  if (!req.url.startsWith('/api') && !req.url.startsWith('/assets') && req.url !== '/' && !req.url.includes('.')) {
    const apiRoutes = ['/auth', '/courses', '/projects', '/assessments', '/career-goals', '/skills', '/profile', '/onboarding', '/roadmap', '/recommendations', '/chat', '/dashboard', '/what-if', '/gemini-key'];
    if (apiRoutes.some(r => req.url.startsWith(r))) {
      req.url = '/api' + req.url;
    }
  }
  next();
});

// ---------------- LOAD KNOWLEDGE BASE DATA ---------------- //
const loadJson = (filename: string) => {
  const candidatePaths = [
    path.join(__dirname, 'data', filename),
    path.join(process.cwd(), 'server', 'data', filename),
    path.join(process.cwd(), 'backend', 'data', filename),
    path.join(process.cwd(), 'data', filename),
    path.join(__dirname, '..', 'server', 'data', filename),
    path.join(__dirname, '..', 'backend', 'data', filename)
  ];
  for (const filePath of candidatePaths) {
    if (fs.existsSync(filePath)) {
      try {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      } catch (e) {
        console.error(`Error loading ${filename} from ${filePath}:`, e);
      }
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

const getStoreFilePath = () => {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'ampora_users_store.json');
  }
  return path.join(__dirname, 'data', 'users_store.json');
};

let usersDb: Record<string, UserState> = {};

function buildDefaultRoadmapForUser(user: UserState, goalId: string = 'fullstack_developer') {
  const goal = careerGoalsData.find((g: any) => g.id === goalId) || careerGoalsData[0];
  const defaultGoalId = goal?.id || 'fullstack_developer';

  const userSkills: Record<string, { proficiency: number; verified: boolean }> = {
    python: { proficiency: 0.25, verified: false },
    html_css: { proficiency: 0.50, verified: false },
    javascript: { proficiency: 0.50, verified: true },
    statistics: { proficiency: 0.75, verified: true }
  };

  const userProficiencies: Record<string, number> = {};
  Object.keys(userSkills).forEach(k => userProficiencies[k] = userSkills[k].proficiency);
  const readinessScore = calculateReadinessScore(goal?.required_skills || [], userProficiencies) || 68.5;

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
      reason = 'Proficiency achieved (≥70%). Verified competency.';
    } else if (prereqsMet && !hasSetCurrent) {
      status = 'CURRENT';
      reason = `Active focus milestone. Addresses ${Math.round((0.75 - prof) * 100)}% gap.`;
      hasSetCurrent = true;
    } else if (prereqsMet) {
      status = 'UNLOCKED';
      reason = 'Prerequisites satisfied. Ready to start.';
    } else {
      status = 'LOCKED';
      reason = `Requires prerequisites: ${missing.join(', ')}`;
    }

    const est = bestCourse?.duration_hours || 20;
    if (status !== 'COMPLETED') totalHours += est;

    return {
      id: `item-${skillId}`,
      skill_id: skillId,
      skill_name: skillObj?.name || skillId,
      category: skillObj?.category || 'General',
      title: bestCourse?.title || `Master ${skillObj?.name || skillId}`,
      description: bestCourse?.description || skillObj?.description || '',
      order_index: index,
      status,
      reason,
      estimated_hours: est,
      course: bestCourse,
      project: matchedProject,
      assessment: matchedAssessment,
      prerequisites: prereqMap[skillId] || []
    };
  });

  user.profile = {
    careerGoalId: defaultGoalId,
    customGoal: '',
    previousExperience: 'Computer science background with Python & Web development experience.',
    interests: ['AI', 'Deep Learning', 'Robotics', 'Full Stack Web'],
    learningPreference: 'Mixed',
    availableHoursPerDay: 2.0,
    readinessScore
  };
  user.skills = userSkills;
  user.activeRoadmap = {
    id: `roadmap-${Date.now()}`,
    careerGoalId: defaultGoalId,
    totalEstimatedHours: totalHours || 120,
    paceHoursPerDay: 2.0,
    items: roadmapItems
  };
}

const loadUsersDb = () => {
  const paths = [
    path.join(os.tmpdir(), 'ampora_users_store.json'),
    path.join(__dirname, 'data', 'users_store.json'),
    path.join(process.cwd(), 'server', 'data', 'users_store.json')
  ];

  for (const p of paths) {
    if (fs.existsSync(p)) {
      try {
        const loaded = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (loaded && typeof loaded === 'object') {
          delete loaded['demo-alex-ml-001'];
          usersDb = loaded;
        }
        break;
      } catch (e) {
        console.error(`Error reading ${p}:`, e);
      }
    }
  }
};

const saveUsersDb = () => {
  try {
    const targetFile = getStoreFilePath();
    fs.writeFileSync(targetFile, JSON.stringify(usersDb, null, 2), 'utf-8');
  } catch (e) {
    // Non-fatal for read-only serverless filesystems
    console.warn('Notice: In-memory DB active:', e);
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

// ---------------- DEVELOPER MANAGED LLM & CHAT ENGINE ---------------- //
const DEVELOPER_AI_KEY = process.env.GROQ_API_KEY || process.env.AI_API_KEY || '';

async function queryLLM(apiKey: string, systemContext: string, userMessage: string, history: any[] = []): Promise<string | null> {
  if (!apiKey || apiKey.trim().length === 0) return null;
  const key = apiKey.trim();

  // 1. Groq Cloud (Ultra-Fast 120B / 27B Real LLM)
  if (key.startsWith('gsk_')) {
    const groqModels = [
      'openai/gpt-oss-120b',
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.6-27b',
      'groq/compound'
    ];

    for (const gModel of groqModels) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${key}`
          },
          body: JSON.stringify({
            model: gModel,
            messages: [
              { role: 'system', content: systemContext },
              ...(history || []).slice(-8).map(h => ({ role: h.role, content: h.content })),
              { role: 'user', content: userMessage }
            ],
            temperature: 0.7
          })
        });
        if (res.ok) {
          const data = await res.json();
          const text = data.choices?.[0]?.message?.content;
          if (text && text.trim().length > 0) return text;
        }
      } catch (e) {
        console.warn(`Groq model ${gModel} error:`, e);
      }
    }
  }

  // 2. OpenAI (GPT-4o, GPT-4o-mini)
  if (key.startsWith('sk-') && !key.startsWith('sk-or-')) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemContext },
            ...(history || []).slice(-8).map(h => ({ role: h.role, content: h.content })),
            { role: 'user', content: userMessage }
          ],
          temperature: 0.7
        })
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text && text.trim().length > 0) return text;
      }
    } catch (e) {
      console.warn('OpenAI API error:', e);
    }
  }

  // 3. OpenRouter (Open-source Free AI Gateway)
  if (key.startsWith('sk-or-')) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify({
          model: 'google/gemini-2.0-flash-lite:free',
          messages: [
            { role: 'system', content: systemContext },
            ...(history || []).slice(-8).map(h => ({ role: h.role, content: h.content })),
            { role: 'user', content: userMessage }
          ]
        })
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text && text.trim().length > 0) return text;
      }
    } catch (e) {
      console.warn('OpenRouter API error:', e);
    }
  }

  // 4. Hugging Face Serverless Inference API (100% Free - hf_...)
  if (key.startsWith('hf_')) {
    try {
      const res = await fetch('https://api-inference.huggingface.co/models/Qwen/Qwen2.5-Coder-32B-Instruct/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify({
          model: 'Qwen/Qwen2.5-Coder-32B-Instruct',
          messages: [
            { role: 'system', content: systemContext },
            ...(history || []).slice(-8).map(h => ({ role: h.role, content: h.content })),
            { role: 'user', content: userMessage }
          ],
          max_tokens: 1024
        })
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text && text.trim().length > 0) return text;
      }
    } catch (e) {
      console.warn('Hugging Face API error:', e);
    }
  }

  // 4. Google Gemini API (AI Studio / Vertex / Generative Language API)
  const modelsToTry = [
    'gemini-2.5-flash',
    'gemini-1.5-flash',
    'gemini-2.0-flash',
    'gemini-3.6-flash',
    'gemini-pro-latest'
  ];

  for (const modelName of modelsToTry) {
    try {
      const genAI = new GoogleGenerativeAI(key);
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: systemContext
      });

      const formattedHistory = (history || []).slice(-6).map(h => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }]
      }));

      const chat = model.startChat({
        history: formattedHistory
      });

      const result = await chat.sendMessage(userMessage);
      const response = await result.response;
      const text = response.text();
      if (text && text.trim().length > 0) {
        return text;
      }
    } catch (error: any) {
      // Try direct REST endpoint for this model
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${key}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemContext }] },
            contents: [
              ...(history || []).slice(-6).map(h => ({
                role: h.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: h.content }]
              })),
              { role: 'user', parts: [{ text: userMessage }] }
            ]
          })
        });
        if (res.ok) {
          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text && text.trim().length > 0) return text;
        }
      } catch (e) {}
    }
  }
  return null;
}

async function generateAIResponse(user: UserState, userMessage: string, explicitKey?: string): Promise<string> {
  const goal = careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);
  const roadmapResp = formatRoadmapResponse(user);
  const currentMilestone = roadmapResp?.next_best_action?.skill_name || 'Foundations';
  const nextAction = roadmapResp?.next_best_action?.title || 'Take diagnostic assessment';
  const readiness = user.profile?.readinessScore || 0.0;

  // Tracked courses progress summary for AI context
  const progressList = Object.entries(user.courseProgress || {}).map(([cId, p]) => {
    const c = coursesData.find((item: any) => item.id === cId);
    return `• ${c?.title || cId}: ${p.status} (${p.progressPct}% completed)`;
  }).join('\n');

  // Filter 100% free courses for the user's specific career goal
  const trackCourses = coursesData.filter((c: any) => !goal || (c.career_goals || []).includes(goal.id) || (goal.required_skills || []).some((r: any) => r.skill_id === c.skill_id));
  const coursesList = (trackCourses.length > 0 ? trackCourses : coursesData.slice(0, 15)).map((c: any) => `• [${c.title}](${c.url}) (${c.difficulty}, ~${c.duration_hours} hrs, 100% Free & Self-Paced, Provider: ${c.source})`).join('\n');
  const projectsList = projectsData.slice(0, 8).map((p: any) => `• Capstone Project: **${p.title}** (${p.difficulty}, ~${p.estimated_hours} hrs) - Deliverables: ${(p.deliverables || []).join(', ')}`).join('\n');

  const systemInstruction = `You are Ampora AI Mentor — a warm, brilliant, and deeply encouraging AI Technical Career Coach and Computer Science Professor powered by Google Gemini and modern AI.
You are directly advising ${user.fullName}.

=== STUDENT PROFILE ===
• Target Career Track: ${goal?.title || 'Custom Tech Track'}
• Current AI Career Match: ${readiness}%
• Active Bottleneck Milestone: ${currentMilestone}
• Immediate Next Step: ${nextAction}
• Daily Study Pacing: ${user.profile?.availableHoursPerDay || 2.0} hours/day

=== STUDENT'S ACTIVE COURSE PROGRESS ===
${progressList || 'No courses started yet.'}

=== VERIFIED 100% FREE & SELF-PACED COURSE CATALOG ===
${coursesList}

=== INDUSTRY CAPSTONE PROJECTS ===
${projectsList}

=== CONVERSATIONAL GUIDELINES ===
1. **Natural & Human Tone**: Speak fluidly, warmly, and naturally, just like Google Gemini or ChatGPT on the web. Do NOT use robotic headers or template disclaimers.
2. **Context-Aware Dialogue**: Maintain conversational continuity across previous messages. If you previously asked a question (e.g. asking if they are building a form or navbar), respond directly to their specific answer.
3. **Technical Mastery**: When answering doubts (e.g. HTML, CSS, React, Python, Docker, SQL, Calculus), give clear, intuitive explanations followed by production-grade code with syntax highlighting or LaTeX formulas.
4. **Course & Project Guidance**: When asked for recommendations or project ideas, guide the student towards their target role with clickable links [Course Name](URL) from the catalog above and step-by-step project architectures.
5. **Encouraging & Action-Oriented**: Motivate the student, acknowledge their progress, and give clear, actionable next steps.`;

  // Use developer configured key first, then custom/fallback keys
  const activeKey = DEVELOPER_AI_KEY || explicitKey || user.geminiApiKey || GEMINI_API_KEY;

  if (activeKey) {
    const llmReply = await queryLLM(activeKey, systemInstruction, userMessage, user.chatHistory);
    if (llmReply && llmReply.trim().length > 0) {
      return llmReply;
    }
  }

  // Conversational Multi-Turn Memory & Intent Analysis
  const q = userMessage.toLowerCase().trim();
  const prevMessages = (user.chatHistory || []).slice(-4);
  const lastAssistantMsg = [...prevMessages].reverse().find(m => m.role === 'assistant')?.content.toLowerCase() || '';

  // Multi-Turn Context Follow-Up: If the previous message was about HTML forms/layouts
  if (lastAssistantMsg.includes('form') || lastAssistantMsg.includes('html') || lastAssistantMsg.includes('structure the html')) {
    if (q.includes('form') || q.includes('login') || q.includes('input') || q.includes('signup') || q.includes('validation') || q.includes('yes') || q.includes('build')) {
      return `### 📝 Building a Semantic & Accessible Login Form in HTML5 & CSS

Here is a clean, production-ready login form with HTML5 form validation, accessibility attributes (\`aria-\`), and modern styling:

\`\`\`html
<form class="auth-card" action="/login" method="POST" novalidate>
  <h2>Welcome Back to Ampora</h2>
  <p>Sign in to continue your personalized learning path</p>

  <!-- Email Field -->
  <div class="form-group">
    <label for="email">Email Address</label>
    <input
      type="email"
      id="email"
      name="email"
      placeholder="you@example.com"
      required
      aria-describedby="email-help"
      autocomplete="email"
    />
    <small id="email-help">We'll never share your email.</small>
  </div>

  <!-- Password Field -->
  <div class="form-group">
    <label for="password">Password</label>
    <input
      type="password"
      id="password"
      name="password"
      placeholder="••••••••"
      minlength="8"
      required
      autocomplete="current-password"
    />
  </div>

  <!-- Submit Button -->
  <button type="submit" class="btn-primary">
    Sign In to Ampora
  </button>
</form>
\`\`\`

#### 🎨 Modern Tailwind Styling for this Form:
\`\`\`tsx
<form className="max-w-md mx-auto p-8 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
  <h2 className="text-xl font-black text-slate-900">Sign In</h2>
  
  <div>
    <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
    <input
      type="email"
      required
      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
      placeholder="you@example.com"
    />
  </div>

  <div>
    <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
    <input
      type="password"
      required
      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
      placeholder="••••••••"
    />
  </div>

  <button type="submit" className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all">
    Sign In
  </button>
</form>
\`\`\`

🤔 **Next Step for You**: Would you like to add client-side password validation (e.g. matching regex rules or React \`useState\`), or connect it to an API endpoint?`;
    }
  }

  // If user asks about courses / what to learn / recommendations
  if (q.includes('recommend') || q.includes('course') || q.includes('suggest') || q.includes('learn') || q.includes('study') || q.includes('path') || q.includes('resource')) {
    // Search courses that match user's explicit query keywords or match their target goal
    let matched = semanticSearch(coursesData, q, ['title', 'description', 'skill_id', 'source']);
    if (!matched || matched.length === 0) {
      matched = coursesData.filter((c: any) => (goal?.required_skills || []).some((r: any) => r.skill_id === c.skill_id));
    }
    const topMatches = (matched.length > 0 ? matched : coursesData).slice(0, 3);
    const courseList = topMatches.map((c: any) => `• [**${c.title}**](${c.url})  
  📚 *Provider*: ${c.source} | ⏱️ *Duration*: ~${c.duration_hours} hrs | 🏷️ *Level*: ${c.difficulty} | 🟢 **100% Free & Self-Paced**  
  💡 *Why it fits you*: ${c.description.slice(0, 140)}...`).join('\n\n');

    return `### 🎯 Customized Course Recommendations for ${user.fullName}

Here are the top verified, **100% free & self-paced courses** tailored to your inquiry for **${goal?.title || 'your career goal'}** (Current Match: **${readiness}%**):

${courseList}

---

### 🗺️ My Mentorship Advice for Today:
1. **Focus on your bottleneck**: Your current active milestone is **${currentMilestone}**.
2. **Immediate Action**: Tackle **${nextAction}** to build momentum and unlock downstream modules.

🤔 **Mentor Question for You**: Which of these areas do you feel you need the most hands-on practice with right now? Let me know, and I can give you a tailored practice problem or project structure!`;
  }

  // If user asks about projects or building things
  if (q.includes('project') || q.includes('build') || q.includes('portfolio') || q.includes('capstone') || q.includes('create')) {
    let matchedProj = semanticSearch(projectsData, q, ['title', 'description', 'skill_id']);
    const proj = matchedProj.length > 0 ? matchedProj[0] : (projectsData.find((p: any) => (goal?.required_skills || []).some((r: any) => r.skill_id === p.skill_id)) || projectsData[0]);

    return `### 🚀 Recommended Capstone Project: **${proj.title}**

Building this project will demonstrate industry-ready capabilities to evaluators and recruiters!

- **Target Domain**: ${proj.skill_id.toUpperCase()}
- **Difficulty**: ${proj.difficulty} (~${proj.estimated_hours} hours)
- **Core Summary**: ${proj.description}

#### 📋 Key Deliverables & Features to Build:
${(proj.deliverables || []).map((d: string) => `• ✅ **${d}**`).join('\n')}

#### 🛠️ Recommended Step-by-Step Architecture:
1. **Foundation & Data Layer**: Design schema, database connections (PostgreSQL/MongoDB/ChromaDB), and mock inputs.
2. **API & Business Logic**: Build robust asynchronous endpoints with FastAPI or Node.js/Express.
3. **Interactive Frontend**: Construct clean UI components with React, TypeScript, and Tailwind CSS.
4. **Testing & Deployment**: Implement unit tests (pytest/jest) and containerize with Docker for deployment.

💬 **How I can help you right now**: Would you like me to write the initial starter code, draft the API endpoints, or help design the database architecture for this project?`;
  }

  // If user asks about HTML / Web Markup
  if (q.includes('html') || q.includes('markup') || q.includes('dom') || q.includes('tag')) {
    return `### 🌐 HTML5 (HyperText Markup Language) & Modern Web Semantics

**HTML5** is the foundational building block of the Web. It structures content semantically so browsers, screen readers, and search engines understand the meaning and hierarchy of a web application.

#### 1. Core Semantic Elements (Best Practices):
- \`<header>\` / \`<nav>\`: Site branding and navigation links.
- \`<main>\`: The dominant, unique content of the page.
- \`<section>\` & \`<article>\`: Thematic groupings and self-contained syndicatable content.
- \`<footer>\`: Authorship, copyright, and auxiliary links.

#### 💻 Production-Grade HTML5 Boilerplate:
\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ampora Learning Platform</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header>
    <nav aria-label="Main Navigation">
      <a href="/">Home</a>
      <a href="/courses">Courses</a>
    </nav>
  </header>

  <main id="content">
    <article>
      <h1>Mastering Semantic HTML5</h1>
      <p>Semantic tags improve accessibility (a11y) and SEO rankings.</p>
    </article>
  </main>

  <footer>
    <p>&copy; 2026 Ampora. All rights reserved.</p>
  </footer>
</body>
</html>
\`\`\`

#### 🎓 Recommended 100% Free Interactive Course:
• [**Responsive Web Design Certification**](https://www.freecodecamp.org/learn/2022/responsive-web-design/) — *Beginner* (~30 hrs, freeCodeCamp)

🤔 **Mentor Question**: Are you building a specific web form, navigation layout, or landing page right now? Tell me what you're working on, and I'll help you structure the HTML!`;
  }

  // If user asks about CSS, Tailwind, Flexbox, or Grid
  if (q.includes('css') || q.includes('tailwind') || q.includes('flexbox') || q.includes('grid') || q.includes('style') || q.includes('responsive')) {
    return `### 🎨 Modern CSS & Responsive Layout Systems

Modern CSS allows you to build fluid, adaptable, and high-performance user interfaces across all device screen sizes.

#### 1. Flexbox vs. CSS Grid (When to use which):
- **Flexbox (1D Layout)**: Best for linear components (navbars, button groups, centering items).
  \`\`\`css
  .navbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
  }
  \`\`\`
- **CSS Grid (2D Layout)**: Best for structured page grids (dashboards, product cards).
  \`\`\`css
  .dashboard-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1.5rem;
  }
  \`\`\`

#### 2. Modern Tailwind CSS Equivalents:
\`\`\`tsx
// Responsive Flex Navbar with Tailwind
<nav className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-2xl">
  <span className="font-extrabold text-blue-600">Ampora</span>
  <div className="flex items-center gap-3">
    <button className="px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700">
      Dashboard
    </button>
  </div>
</nav>
\`\`\`

#### 🎓 Recommended 100% Free Course:
• [**Tailwind CSS: From Beginner to Modern UI Pro**](https://tailwindcss.com/docs) — *100% Free Docs & Interactive Video*

🤔 **Mentor Question**: Do you need help centering an element, building a multi-column grid, or implementing a dark mode toggle?`;
  }

  // If user asks about JavaScript / TypeScript
  if (q.includes('javascript') || q.includes('typescript') || q.includes('js') || q.includes('ts') || q.includes('async') || q.includes('promise')) {
    return `### ⚡ Modern JavaScript (ES6+) & TypeScript Architecture

JavaScript runs asynchronously on an **Event Loop**, allowing non-blocking I/O operations (API calls, timers, user events).

#### 1. Asynchronous Patterns (Promises & \`async/await\`):
\`\`\`typescript
interface CourseData {
  id: string;
  title: string;
  duration_hours: number;
}

// Clean async fetch with error handling in TypeScript
async function fetchCourseCatalog(skillId: string): Promise<CourseData[]> {
  try {
    const response = await fetch(\`/api/courses?skill_id=\${skillId}\`);
    if (!response.ok) {
      throw new Error(\`HTTP Error: \${response.status}\`);
    }
    const courses: CourseData[] = await response.json();
    return courses;
  } catch (error: any) {
    console.error("Failed to load courses:", error.message);
    return [];
  }
}
\`\`\`

#### 2. Key Concepts to Master:
1. **Scope & Closures**: Functions retain access to their outer lexical scope.
2. **Array Methods**: \`.map()\`, \`.filter()\`, \`.reduce()\` for clean functional programming.
3. **TypeScript Types**: Use \`interface\` for objects and \`type\` for union/primitives.

#### 🎓 Recommended 100% Free Interactive Courses:
• [**JavaScript Algorithms and Data Structures**](https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/) (freeCodeCamp)  
• [**TypeScript Handbook & Sandbox**](https://www.typescriptlang.org/docs/handbook/intro.html) (Microsoft)

🤔 **Mentor Question**: What JavaScript or TypeScript feature (e.g. Promises, generics, closures) would you like to practice today?`;
  }

  // If user asks about Python, FastAPI, or Backend
  if (q.includes('python') || q.includes('fastapi') || q.includes('backend') || q.includes('api') || q.includes('endpoint')) {
    return `### 🐍 Python Programming & High-Performance FastAPI Services

Python is the leading programming language for Artificial Intelligence, Data Engineering, and modern asynchronous web backends.

#### 💻 Production FastAPI Asynchronous REST Endpoint:
\`\`\`python
from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel, EmailStr
from typing import List, Optional

app = FastAPI(title="Ampora Learning Engine API", version="2.0")

class LearnerRegisterRequest(BaseModel):
    full_name: str
    email: EmailStr
    career_goal_id: str

class RoadmapResponse(BaseModel):
    user_id: str
    readiness_score: float
    next_action: str

@app.post("/api/learners/onboard", response_model=RoadmapResponse)
async def onboard_learner(req: LearnerRegisterRequest):
    if not req.full_name.strip():
        raise HTTPException(status_code=400, detail="Full name is required")
    
    # Calculate initial readiness score
    initial_score = 15.0
    return {
        "user_id": f"user-{req.email}",
        "readiness_score": initial_score,
        "next_action": "Complete Foundations Diagnostic"
    }
\`\`\`

#### 🎓 Recommended 100% Free Courses:
• [**CS50's Introduction to Programming with Python**](https://cs50.harvard.edu/python/) (Harvard CS50)  
• [**Building High-Performance APIs with FastAPI**](https://fastapi.tiangolo.com/tutorial/) (FastAPI Official)

🤔 **Mentor Question**: Are you looking to write a Python script for data analysis, build a REST API, or solve an algorithmic problem?`;
  }

  // If user asks about SQL, Databases, PostgreSQL, MongoDB
  if (q.includes('sql') || q.includes('database') || q.includes('postgres') || q.includes('mongo') || q.includes('query') || q.includes('table')) {
    return `### 🗄️ SQL & Relational Database Architecture

Relational databases (like PostgreSQL) store structured data in tables with ACID guarantees (Atomicity, Consistency, Isolation, Durability).

#### 1. Essential SQL Operations (Joins & Grouping):
\`\`\`sql
-- Retrieve active learners, their career track, and completed milestone count
SELECT 
    u.id AS user_id,
    u.full_name,
    u.email,
    g.title AS career_goal,
    COUNT(CASE WHEN r.status = 'COMPLETED' THEN 1 END) AS completed_milestones
FROM users u
JOIN career_goals g ON u.career_goal_id = g.id
LEFT JOIN roadmap_items r ON u.id = r.user_id
GROUP BY u.id, u.full_name, u.email, g.title
ORDER BY completed_milestones DESC;
\`\`\`

#### 2. Indexing Best Practice:
Always add indexes (B-Tree) to columns used frequently in \`WHERE\`, \`JOIN\`, and \`ORDER BY\` clauses:
\`\`\`sql
CREATE INDEX idx_users_email ON users(email);
\`\`\`

#### 🎓 Recommended 100% Free Course:
• [**Relational Database & SQL Certification (PostgreSQL & Bash)**](https://www.freecodecamp.org/learn/relational-database/) (freeCodeCamp)

🤔 **Mentor Question**: Would you like help designing a database schema for your app or optimizing a slow query?`;
  }

  // If user asks about Machine Learning / Data Science
  if (q.includes('machine learning') || q.includes('data science') || q.includes('pandas') || q.includes('numpy') || q.includes('scikit') || q.includes('model')) {
    return `### 📊 Machine Learning Pipeline & Data Science Workflow

A standard production Machine Learning workflow consists of 5 phases:

$$\\text{Raw Data} \\longrightarrow \\text{EDA & Preprocessing} \\longrightarrow \\text{Feature Engineering} \\longrightarrow \\text{Model Training} \\longrightarrow \\text{Evaluation}$$

#### 💻 Complete Scikit-Learn Pipeline Example:
\`\`\`python
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report

# 1. Load dataset
data = pd.DataFrame({
    'study_hours': [10, 25, 40, 5, 50, 15, 30, 8],
    'quiz_score': [60, 85, 95, 45, 98, 70, 88, 55],
    'completed': [0, 1, 1, 0, 1, 0, 1, 0]
})

X = data[['study_hours', 'quiz_score']]
y = data['completed']

# 2. Split & Scale
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42)
scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

# 3. Train Model
model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train_scaled, y_train)

# 4. Predict
preds = model.predict(X_test_scaled)
print("Classification Report:\\n", classification_report(y_test, preds))
\`\`\`

#### 🎓 Recommended 100% Free Courses:
• [**Stanford CS229: Machine Learning with Andrew Ng**](https://cs229.stanford.edu/) (Stanford Online)  
• [**Pandas & Feature Engineering Micro-Courses**](https://www.kaggle.com/learn) (Kaggle Learn)

🤔 **Mentor Question**: What dataset or machine learning problem (Classification, Regression, Clustering) are you tackling?`;
  }

  // If user asks about Docker, Kubernetes, Linux, or Cloud
  if (q.includes('docker') || q.includes('kubernetes') || q.includes('k8s') || q.includes('linux') || q.includes('cloud') || q.includes('aws') || q.includes('git') || q.includes('devops')) {
    return `### 🐳 Containerization (Docker) & Cloud DevOps Architecture

Docker packages applications and all their dependencies into standardized units (containers) ensuring they run identically in development and cloud production environments.

#### 💻 Production Multi-Stage Dockerfile (Node.js / React / TypeScript):
\`\`\`dockerfile
# Stage 1: Build Phase
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Production Runtime
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
RUN npm ci --only=production
EXPOSE 3000
CMD ["node", "dist/index.js"]
\`\`\`

#### 🛠️ Essential Docker Commands:
- \`docker build -t ampora-app .\`: Build container image.
- \`docker run -p 3000:3000 ampora-app\`: Run container with port forwarding.
- \`docker-compose up -d\`: Orchestrate multi-container app in background.

#### 🎓 Recommended 100% Free Courses:
• [**MIT: The Missing Semester of Your CS Education (Linux CLI)**](https://missing.csail.mit.edu/) (MIT)  
• [**Docker Foundations & Containerization Course**](https://docs.docker.com/get-started/) (freeCodeCamp & Docker)

🤔 **Mentor Question**: Do you need help writing a \`Dockerfile\`, setting up GitHub Actions CI/CD, or configuring cloud deployment on Render/AWS?`;
  }

  // If user asks about Cybersecurity, Security, or OWASP
  if (q.includes('security') || q.includes('cyber') || q.includes('auth') || q.includes('jwt') || q.includes('owasp') || q.includes('crypto')) {
    return `### 🛡️ Application Security & OWASP Top 10 Defenses

Securing web applications requires defense-in-depth across authentication, data transport, and access control layers.

#### Top Vulnerabilities & Defenses:
1. **Injection (SQLi / XSS)**: Never concatenate user inputs into SQL queries or HTML. Always use parameterized queries (ORM/Prepared Statements) and HTML escaping.
2. **Broken Authentication**: Use HTTPS, secure HTTP-only cookies for JWT storage, enforce bcrypt password hashing with salt rounds $\\ge 12$, and implement rate limiting.
3. **Broken Object Level Authorization (BOLA)**: Always verify that the authenticated user owns the resource they are requesting:
   \`\`\`typescript
   if (resource.ownerId !== req.user.id) {
     return res.status(403).json({ error: "Access Denied" });
   }
   \`\`\`

#### 🎓 Recommended 100% Free Interactive Labs:
• [**PortSwigger Web Security Academy (Interactive OWASP Labs)**](https://portswigger.net/web-security) (PortSwigger)  
• [**Applied Cryptography with Dan Boneh**](https://crypto.stanford.edu/~dabo/courses/OnlineCrypto/) (Stanford Online)

🤔 **Mentor Question**: Would you like to review JWT authentication security, CORS configuration, or penetration testing fundamentals?`;
  }

  // Conversational default with active user profile
  return `Hello **${user.fullName}**! 👋

I am your **Ampora AI Learning Mentor**. I'm here to answer your technical questions, guide your hands-on coding, and recommend the best free courses for **${goal?.title || 'your career goal'}**.

### Your Real-Time Learning Snapshot:
• 🎯 **Target Track**: ${goal?.title || 'Custom Track'}
• 📊 **Career Readiness Score**: **${readiness}%**
• ⚡ **Current Bottleneck Milestone**: **${currentMilestone}** (Next: *${nextAction}*)

---

### What would you like to explore today?
- 🌐 **Web Development**: Ask about *HTML5, CSS Flexbox/Grid, JavaScript, TypeScript, React*.
- 🐍 **Python & Backend**: Ask about *FastAPI, SQL Databases, Data Engineering*.
- 🧠 **AI & Machine Learning**: Ask about *Neural Networks, Backpropagation, Transformers, RAG*.
- 🐳 **DevOps & Cloud**: Ask about *Docker, Kubernetes, Linux CLI, Git*.
- 📚 **Courses & Projects**: Ask for customized free course recommendations or capstone project roadmaps.

Type any topic or doubt above, and let's dive in!`;
}

// ---------------- AUTH MIDDLEWARE ---------------- //

// Helper: Build dynamic custom roadmap for user given their selected goal and initial skills
function buildRoadmapForUserWithSkills(user: UserState, careerGoalId: string, userSkills: Record<string, { proficiency: number; verified: boolean }>) {
  const goal = careerGoalsData.find((g: any) => g.id === careerGoalId);
  if (!goal) return;

  const userProficiencies: Record<string, number> = {};
  Object.keys(userSkills || {}).forEach(k => userProficiencies[k] = userSkills[k].proficiency);

  const requiredIds = (goal.required_skills || []).map((r: any) => r.skill_id);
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
    careerGoalId: careerGoalId,
    totalEstimatedHours: totalHours,
    paceHoursPerDay: user.profile?.availableHoursPerDay || 2.0,
    items: roadmapItems
  };
}

function authenticateUser(req: Request, res: Response, next: any) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      const decoded: any = jwt.verify(token, SECRET_KEY);
      let user = usersDb[decoded.sub];
      
      // Hydrate state dynamically for serverless execution environments
      if (!user && decoded.email) {
        user = {
          id: decoded.sub,
          email: decoded.email,
          fullName: decoded.fullName || decoded.email.split('@')[0],
          photoUrl: decoded.photoUrl,
          streakDays: 1,
          profile: decoded.profile || null,
          skills: decoded.skills || {},
          activeRoadmap: null,
          assessmentResults: [],
          chatHistory: [],
          feedbacks: []
        };
        if (user.profile && user.profile.careerGoalId) {
          buildRoadmapForUserWithSkills(user, user.profile.careerGoalId, user.skills);
        }
        usersDb[decoded.sub] = user;
        saveUsersDb();
      }

      if (user) {
        (req as any).user = user;
        return next();
      }
    } catch (e) {
      // invalid or expired token
    }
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

  const hasProfile = !!(user.profile && user.profile.careerGoalId);

  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      photoUrl: user.photoUrl,
      hasProfile,
      profile: user.profile,
      skills: user.skills,
      careerGoalId: user.profile?.careerGoalId || null
    },
    SECRET_KEY,
    { expiresIn: '7d' }
  );

  res.json({
    access_token: token,
    token_type: 'bearer',
    user_id: user.id,
    email: user.email,
    full_name: user.fullName,
    photo_url: user.photoUrl,
    has_profile: hasProfile
  });
});

// Register Endpoint (Seamless signup/signin)
app.post('/api/auth/register', (req, res) => {
  const { email, full_name } = req.body;
  if (!email) return res.status(400).json({ detail: 'Email is required' });

  const normalizedEmail = email.trim().toLowerCase();
  let user = Object.values(usersDb).find(u => u.email.toLowerCase() === normalizedEmail);
  
  if (user) {
    if (full_name) user.fullName = full_name;
    saveUsersDb();
    const hasProfile = !!(user.profile && user.profile.careerGoalId);
    const token = jwt.sign(
      {
        sub: user.id,
        email: user.email,
        fullName: user.fullName,
        photoUrl: user.photoUrl,
        hasProfile,
        profile: user.profile,
        skills: user.skills,
        careerGoalId: user.profile?.careerGoalId || null
      },
      SECRET_KEY,
      { expiresIn: '7d' }
    );
    return res.json({
      access_token: token,
      token_type: 'bearer',
      user_id: user.id,
      email: user.email,
      full_name: user.fullName,
      has_profile: hasProfile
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

  const token = jwt.sign(
    {
      sub: userId,
      email: normalizedEmail,
      fullName: newUser.fullName,
      hasProfile: false,
      profile: null,
      skills: {},
      careerGoalId: null
    },
    SECRET_KEY,
    { expiresIn: '7d' }
  );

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

  const hasProfile = !!(user.profile && user.profile.careerGoalId);

  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      photoUrl: user.photoUrl,
      hasProfile,
      profile: user.profile,
      skills: user.skills,
      careerGoalId: user.profile?.careerGoalId || null
    },
    SECRET_KEY,
    { expiresIn: '7d' }
  );

  res.json({
    access_token: token,
    token_type: 'bearer',
    user_id: user.id,
    email: user.email,
    full_name: user.fullName,
    photo_url: user.photoUrl,
    has_profile: hasProfile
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

  buildRoadmapForUserWithSkills(user, career_goal_id, userSkills);

  saveUsersDb();

  const newToken = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      photoUrl: user.photoUrl,
      hasProfile: true,
      profile: user.profile,
      skills: user.skills,
      careerGoalId: user.profile.careerGoalId
    },
    SECRET_KEY,
    { expiresIn: '7d' }
  );

  const roadmapResp = formatRoadmapResponse(user);
  res.json({
    status: 'success',
    access_token: newToken,
    has_profile: true,
    roadmap: roadmapResp
  });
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

// What-If Simulator
app.post('/api/roadmap/what-if', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  const { alternate_goal_id } = req.body;
  const currentGoal = careerGoalsData.find((g: any) => g.id === user.profile?.careerGoalId);
  const altGoal = careerGoalsData.find((g: any) => g.id === alternate_goal_id);

  if (!altGoal) return res.status(404).json({ detail: 'Alternate career goal not found' });

  const userProficiencies: Record<string, number> = {};
  Object.keys(user.skills).forEach(k => userProficiencies[k] = user.skills[k].proficiency);

  const currentReadiness = user.profile?.readinessScore || 0.0;
  const altReadiness = calculateReadinessScore(altGoal.required_skills || [], userProficiencies);

  const altRequiredIds = (altGoal.required_skills || []).map((r: any) => r.skill_id);
  const curRequiredIds = (currentGoal?.required_skills || []).map((r: any) => r.skill_id);

  const transferable = altRequiredIds.filter((s: string) => curRequiredIds.includes(s)).map((s: string) => skillsData.find((sk: any) => sk.id === s)?.name || s);
  const newSkills = altRequiredIds.filter((s: string) => !curRequiredIds.includes(s)).map((s: string) => skillsData.find((sk: any) => sk.id === s)?.name || s);

  const orderedIds = topologicalSort(altRequiredIds);
  const projectedItems = orderedIds.map((sId, idx) => {
    const prof = userProficiencies[sId] || 0.0;
    const skillObj = skillsData.find((s: any) => s.id === sId);
    const bestC = coursesData.find((c: any) => c.skill_id === sId);
    const [prereqsMet] = arePrerequisitesMet(sId, userProficiencies);
    const status = prof >= 0.70 ? 'COMPLETED' : (prereqsMet ? 'UNLOCKED' : 'LOCKED');

    return {
      id: `proj-${sId}`,
      skill_id: sId,
      skill_name: skillObj?.name || sId,
      category: skillObj?.category || 'General',
      title: bestC?.title || `${skillObj?.name || sId} Foundations`,
      description: bestC?.description || '',
      order_index: idx,
      status,
      reason: `Prerequisite-ordered for ${altGoal.title}`,
      estimated_hours: bestC?.duration_hours || 20.0,
      prerequisites: prereqMap[sId] || []
    };
  });

  res.json({
    current_goal_title: currentGoal?.title || 'Current Path',
    current_readiness_score: currentReadiness,
    alternate_goal_id: altGoal.id,
    alternate_goal_title: altGoal.title,
    alternate_readiness_score: altReadiness,
    transferable_skills: transferable,
    new_skills_required: newSkills,
    projected_roadmap_items: projectedItems
  });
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
  res.json({ messages: user.chatHistory || [] });
});

app.delete('/api/chat/history', authenticateUser, (req: any, res) => {
  const user: UserState = req.user;
  user.chatHistory = [];
  saveUsersDb();
  res.json({ status: 'success', message: 'Chat history cleared' });
});

app.post('/api/chat', authenticateUser, async (req: any, res) => {
  const user: UserState = req.user;
  const { message, gemini_api_key, client_history } = req.body;

  if (Array.isArray(client_history) && client_history.length > 0) {
    user.chatHistory = client_history;
  }
  if (!user.chatHistory) {
    user.chatHistory = [];
  }

  user.chatHistory.push({
    id: `msg-${Date.now()}`,
    role: 'user',
    content: message,
    timestamp: new Date().toISOString()
  });

  const responseContent = await generateAIResponse(user, message, gemini_api_key);

  const aiMsg = {
    id: `msg-${Date.now() + 1}`,
    role: 'assistant' as const,
    content: responseContent,
    timestamp: new Date().toISOString()
  };

  user.chatHistory.push(aiMsg);
  saveUsersDb();
  res.json(aiMsg);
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

