from fastapi import APIRouter, HTTPException

from app.models.schemas import LearnerProfile, PersonalizedRoadmapResponse
from app.services.ai_service import ai_service

router = APIRouter()


@router.post("/generate", response_model=PersonalizedRoadmapResponse)
def generate_roadmap(payload: LearnerProfile) -> PersonalizedRoadmapResponse:
    try:
        return ai_service.generate_personalized_roadmap(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
