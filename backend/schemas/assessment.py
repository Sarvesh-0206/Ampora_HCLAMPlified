from pydantic import BaseModel
from typing import List, Dict, Optional, Any

class QuestionOption(BaseModel):
    id: int
    text: str

class QuestionResponse(BaseModel):
    id: str
    question: str
    options: List[str]

class AssessmentDetailResponse(BaseModel):
    id: str
    skill_id: str
    skill_name: str
    title: str
    description: str
    passing_score: float
    questions: List[QuestionResponse]

class AssessmentSubmitRequest(BaseModel):
    answers: Dict[str, int]  # question_id -> chosen option index (0-3)

class QuestionResultDetail(BaseModel):
    question_id: str
    question: str
    user_answer: int
    correct_answer: int
    is_correct: bool
    explanation: str

class AssessmentSubmitResponse(BaseModel):
    assessment_id: str
    skill_id: str
    score: float
    passed: bool
    previous_proficiency: float
    new_proficiency: float
    unlocked_skills: List[str]
    recommendation: str
    readiness_score_change: float
    new_readiness_score: float
    details: List[QuestionResultDetail]
