export interface User {
  id: string;
  email: string;
  full_name: string;
  streak_days: number;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  description: string;
}

export interface SkillGapItem {
  skill_id: string;
  skill_name: string;
  category: string;
  user_proficiency: number;
  required_proficiency: number;
  gap: number;
  status: 'STRONG' | 'IMPROVING' | 'CRITICAL_GAP' | 'RECOMMENDED';
  weight: number;
}

export interface SkillGapAnalysis {
  goal_id: string;
  goal_title: string;
  readiness_score: number;
  strong_skills: SkillGapItem[];
  improving_skills: SkillGapItem[];
  critical_gaps: SkillGapItem[];
  recommended_skills?: SkillGapItem[];
}

export interface Course {
  id: string;
  title: string;
  skill_id: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  duration_hours: number;
  prerequisites: string[];
  learning_type: string;
  source: string;
  url: string;
  rating: number;
  rating_count: number;
  is_free?: boolean;
  cost?: string;
  deadline?: string;
  career_goals?: string[];
  user_progress?: {
    courseId?: string;
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
    progressPct: number;
    lastStudiedAt?: string;
  };
  recommendation_score?: number;
  reasons?: string[];
  breakdown?: {
    goal_relevance: number;
    skill_gap_match: number;
    prerequisite_match: number;
    difficulty_match: number;
    preference_match: number;
  };
  unmet_prerequisites?: string[];
  match_score?: number;
}

export interface Project {
  id: string;
  title: string;
  skill_id: string;
  difficulty: string;
  estimated_hours: number;
  description: string;
  deliverables: string[];
  prerequisites: string[];
  match_score?: number;
}

export interface AssessmentQuestion {
  id: string;
  question: string;
  options: string[];
}

export interface Assessment {
  id: string;
  skill_id: string;
  skill_name?: string;
  title: string;
  description: string;
  passing_score: number;
  questions?: AssessmentQuestion[];
  question_count?: number;
}

export interface QuestionResultDetail {
  question_id: string;
  question: string;
  user_answer: number;
  correct_answer: number;
  is_correct: boolean;
  explanation: string;
}

export interface AssessmentSubmitResult {
  assessment_id: string;
  skill_id: string;
  score: number;
  passed: boolean;
  previous_proficiency: number;
  new_proficiency: number;
  unlocked_skills: string[];
  recommendation: string;
  readiness_score_change: number;
  new_readiness_score: number;
  details: QuestionResultDetail[];
}

export interface RoadmapItem {
  id: string;
  skill_id: string;
  skill_name: string;
  category: string;
  title: string;
  description: string;
  order_index: number;
  status: 'COMPLETED' | 'CURRENT' | 'UNLOCKED' | 'LOCKED';
  reason: string;
  estimated_hours: number;
  course?: Course;
  project?: Project;
  assessment?: Assessment;
  prerequisites: string[];
}

export interface NextBestAction {
  skill_id: string;
  skill_name: string;
  action_type: 'TAKE_ASSESSMENT' | 'START_COURSE' | 'BUILD_PROJECT';
  title: string;
  estimated_minutes: number;
  reason: string;
  unlock_target?: string;
  resource_url?: string;
  assessment_id?: string;
}

export interface Roadmap {
  id: string;
  career_goal_id: string;
  career_goal_title: string;
  total_estimated_hours: number;
  pace_hours_per_day: number;
  estimated_days_to_complete: number;
  completed_milestones: number;
  total_milestones: number;
  items: RoadmapItem[];
  next_best_action?: NextBestAction;
}

export interface CareerGoal {
  id: string;
  title: string;
  category: string;
  description: string;
  required_skills: { skill_id: string; min_proficiency: number; weight: number }[];
  recommended_skills: { skill_id: string; min_proficiency: number; weight: number }[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggested_actions?: string[];
}

export interface WhatIfAnalysis {
  current_goal_title: string;
  current_readiness_score: number;
  alternate_goal_id: string;
  alternate_goal_title: string;
  alternate_readiness_score: number;
  transferable_skills: string[];
  new_skills_required: string[];
  projected_roadmap_items: RoadmapItem[];
}
