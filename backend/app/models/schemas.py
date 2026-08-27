from typing import Literal

from pydantic import BaseModel, Field


SkillLevel = Literal["Beginner", "Intermediate", "Advanced"]
ExperienceLevel = Literal["Beginner", "Intermediate", "Advanced"]
LearningPreference = Literal["Videos", "Reading", "Projects", "Quizzes"]


class LearnerProfile(BaseModel):
    name: str = Field(default="Student")
    career_goal: str
    skills: dict[str, SkillLevel]
    experience_level: ExperienceLevel = "Beginner"
    completed_courses: list[str] = Field(default_factory=list)
    interests: list[str] = Field(default_factory=list)
    learning_preference: list[LearningPreference] = Field(default_factory=list)
    weekly_study_hours: int = Field(default=5, ge=1, le=80)


class RecommendedResource(BaseModel):
    title: str
    difficulty: ExperienceLevel
    format: LearningPreference
    estimated_hours: int


class RoadmapItem(BaseModel):
    order: int
    topic: str
    skill_to_acquire: str
    recommended_resource: RecommendedResource | None = None
    prerequisites: list[str]
    reason: str
    suggested_project: str
    assessment: str
    status: Literal["available", "locked"]


class PersonalizedRoadmapResponse(BaseModel):
    career_goal: str
    existing_skills: list[str]
    missing_skills: list[str]
    weak_skills: list[str]
    skill_gaps: list[str]
    recommended_next_skill: str | None
    roadmap: list[RoadmapItem]
