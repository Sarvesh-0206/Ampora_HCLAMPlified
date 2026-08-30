from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class SkillRatingInput(BaseModel):
    skill_id: str
    proficiency_level: str  # Beginner, Intermediate, Advanced, Expert

class OnboardingRequest(BaseModel):
    career_goal_id: str
    custom_goal: Optional[str] = None
    skills: List[SkillRatingInput] = []
    previous_experience: Optional[str] = None
    interests: List[str] = []
    learning_preference: str = "Mixed"  # Video, Reading, Projects, Hands-on, Mixed
    available_hours_per_day: float = 2.0

class ProfileResponse(BaseModel):
    user_id: str
    email: str
    full_name: Optional[str]
    streak_days: int
    career_goal_id: Optional[str]
    career_goal_title: Optional[str]
    custom_goal: Optional[str]
    previous_experience: Optional[str]
    interests: List[str]
    learning_preference: str
    available_hours_per_day: float
    readiness_score: float
