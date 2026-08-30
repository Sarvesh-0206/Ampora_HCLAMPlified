from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class CourseSummary(BaseModel):
    id: str
    title: str
    source: str
    url: str
    difficulty: str
    duration_hours: float
    rating: float
    learning_type: str

class ProjectSummary(BaseModel):
    id: str
    title: str
    difficulty: str
    estimated_hours: float
    description: str
    deliverables: List[str]

class AssessmentSummary(BaseModel):
    id: str
    title: str
    passing_score: float
    question_count: int

class RoadmapItemResponse(BaseModel):
    id: str
    skill_id: str
    skill_name: str
    category: str
    title: str
    description: str
    order_index: int
    status: str  # COMPLETED, CURRENT, UNLOCKED, LOCKED
    reason: str
    estimated_hours: float
    course: Optional[CourseSummary] = None
    project: Optional[ProjectSummary] = None
    assessment: Optional[AssessmentSummary] = None
    prerequisites: List[str] = []

class NextBestActionResponse(BaseModel):
    skill_id: str
    skill_name: str
    action_type: str  # "TAKE_ASSESSMENT" or "START_COURSE" or "BUILD_PROJECT"
    title: str
    estimated_minutes: int
    reason: str
    unlock_target: Optional[str] = None
    resource_url: Optional[str] = None
    assessment_id: Optional[str] = None

class RoadmapResponse(BaseModel):
    id: str
    career_goal_id: str
    career_goal_title: str
    total_estimated_hours: float
    pace_hours_per_day: float
    estimated_days_to_complete: int
    completed_milestones: int
    total_milestones: int
    items: List[RoadmapItemResponse]
    next_best_action: Optional[NextBestActionResponse] = None

class RoadmapPaceUpdate(BaseModel):
    pace_hours_per_day: float

class WhatIfRequest(BaseModel):
    alternate_goal_id: str

class WhatIfResponse(BaseModel):
    current_goal_title: str
    current_readiness_score: float
    alternate_goal_id: str
    alternate_goal_title: str
    alternate_readiness_score: float
    transferable_skills: List[str]
    new_skills_required: List[str]
    projected_roadmap_items: List[RoadmapItemResponse]
