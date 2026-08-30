from pydantic import BaseModel
from typing import Optional

class RecommendationFeedbackCreate(BaseModel):
    resource_id: str
    resource_type: str = "course"  # "course" or "project"
    is_helpful: bool
    reason: Optional[str] = None  # "Too difficult", "Already know this", "Not interested", "Too time-consuming", "Not relevant to my goal"
    comment: Optional[str] = None

class FeedbackResponse(BaseModel):
    id: str
    status: str = "success"
    message: str
