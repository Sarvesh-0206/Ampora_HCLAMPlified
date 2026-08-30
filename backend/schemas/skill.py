from pydantic import BaseModel
from typing import List, Optional

class SkillGapItem(BaseModel):
    skill_id: str
    skill_name: str
    category: str
    user_proficiency: float
    required_proficiency: float
    gap: float
    status: str  # STRONG, IMPROVING, CRITICAL_GAP
    weight: float

class SkillGapAnalysisResponse(BaseModel):
    goal_id: str
    goal_title: str
    readiness_score: float  # 0 to 100
    strong_skills: List[SkillGapItem]
    improving_skills: List[SkillGapItem]
    critical_gaps: List[SkillGapItem]
    recommended_skills: List[SkillGapItem]

class SkillProficiencyUpdate(BaseModel):
    skill_id: str
    proficiency: float
