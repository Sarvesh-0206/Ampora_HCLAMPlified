import {
  Skill, SkillGapAnalysis, Course, Project, Assessment,
  AssessmentSubmitResult, Roadmap, CareerGoal, ChatMessage, WhatIfAnalysis
} from '../types';

const API_BASE = '/api';

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export const api = {
  // Auth
  async login(email: string) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'Login failed');
    return data;
  },

  async register(email: string, full_name: string) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, full_name })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'Registration failed');
    return data;
  },

  async googleLogin(email: string, full_name: string, idToken?: string, photoUrl?: string) {
    const res = await fetch(`${API_BASE}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, full_name, idToken, photoUrl })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'Google Sign-In failed');
    return data;
  },

  // Gemini API Key Management
  async saveGeminiKey(geminiApiKey: string) {
    localStorage.setItem('gemini_api_key', geminiApiKey);
    const res = await fetch(`${API_BASE}/user/gemini-key`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ gemini_api_key: geminiApiKey })
    });
    return res.json();
  },

  // Career Goals & Skills
  async getCareerGoals(): Promise<CareerGoal[]> {
    const res = await fetch(`${API_BASE}/career-goals`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load career goals');
    return res.json();
  },

  async getSkills(): Promise<Skill[]> {
    const res = await fetch(`${API_BASE}/skills`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load skills');
    return res.json();
  },

  // Profile & Onboarding
  async getProfile() {
    const res = await fetch(`${API_BASE}/profile`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load profile');
    return res.json();
  },

  async submitOnboarding(data: any): Promise<any> {
    const res = await fetch(`${API_BASE}/onboarding`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to submit onboarding');
    const result = await res.json();
    if (result.access_token) {
      localStorage.setItem('token', result.access_token);
    }
    return result;
  },

  // Dashboard & Gaps
  async getDashboard() {
    const res = await fetch(`${API_BASE}/dashboard`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load dashboard');
    return res.json();
  },

  async getSkillGaps(): Promise<SkillGapAnalysis> {
    const res = await fetch(`${API_BASE}/skills/gaps`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load skill gaps');
    return res.json();
  },

  // Roadmap & What-If
  async getRoadmap(): Promise<Roadmap> {
    const res = await fetch(`${API_BASE}/roadmap`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load roadmap');
    return res.json();
  },

  async updatePacing(pace_hours_per_day: number): Promise<Roadmap> {
    const res = await fetch(`${API_BASE}/roadmap/pacing`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ pace_hours_per_day })
    });
    if (!res.ok) throw new Error('Failed to update pacing');
    return res.json();
  },

  async submitWhatIf(alternate_goal_id: string): Promise<WhatIfAnalysis> {
    const res = await fetch(`${API_BASE}/roadmap/what-if`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ alternate_goal_id })
    });
    if (!res.ok) throw new Error('Failed to run what-if simulation');
    return res.json();
  },

  // Courses & Projects
  async getCourses(query?: string, skillId?: string, difficulty?: string, careerGoalId?: string): Promise<Course[]> {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (skillId) params.append('skill_id', skillId);
    if (difficulty) params.append('difficulty', difficulty);
    if (careerGoalId) params.append('career_goal_id', careerGoalId);

    const res = await fetch(`${API_BASE}/courses?${params.toString()}`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load courses');
    return res.json();
  },

  async updateCourseProgress(courseId: string, progress_pct: number, status?: string) {
    const res = await fetch(`${API_BASE}/courses/${courseId}/progress`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ progress_pct, status })
    });
    if (!res.ok) throw new Error('Failed to update course progress');
    return res.json();
  },

  async getCourseProgress() {
    const res = await fetch(`${API_BASE}/courses/progress`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load course progress');
    return res.json();
  },

  async getProjects(query?: string): Promise<Project[]> {
    const params = new URLSearchParams();
    if (query) params.append('q', query);

    const res = await fetch(`${API_BASE}/projects?${params.toString()}`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load projects');
    return res.json();
  },

  // Assessments
  async getAssessments(): Promise<Assessment[]> {
    const res = await fetch(`${API_BASE}/assessments`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load assessments');
    return res.json();
  },

  async getAssessmentDetail(id: string): Promise<Assessment> {
    const res = await fetch(`${API_BASE}/assessments/${id}`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load assessment details');
    return res.json();
  },

  async submitAssessment(id: string, answers: Record<string, number>): Promise<AssessmentSubmitResult> {
    const res = await fetch(`${API_BASE}/assessments/${id}/submit`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ answers })
    });
    if (!res.ok) throw new Error('Failed to submit assessment');
    return res.json();
  },

  // AI Chat Mentor
  async getChatHistory(): Promise<{ messages: ChatMessage[] }> {
    const res = await fetch(`${API_BASE}/chat/history`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load chat history');
    return res.json();
  },

  async sendChatMessage(message: string, clientHistory?: ChatMessage[]): Promise<ChatMessage> {
    const storedKey = localStorage.getItem('gemini_api_key') || undefined;
    const res = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ message, gemini_api_key: storedKey, client_history: clientHistory })
    });
    if (!res.ok) throw new Error('Failed to send chat message');
    return res.json();
  },

  // Feedback
  async submitFeedback(resourceId: string, resourceType: string, isHelpful: boolean, reason?: string, comment?: string) {
    const res = await fetch(`${API_BASE}/recommendations/feedback`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        resource_id: resourceId,
        resource_type: resourceType,
        is_helpful: isHelpful,
        reason,
        comment
      })
    });
    if (!res.ok) throw new Error('Failed to submit feedback');
    return res.json();
  }
};
