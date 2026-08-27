from fastapi import APIRouter
from pydantic import BaseModel

from app.services.ai_service import ai_service

router = APIRouter()


class ChatRequest(BaseModel):
    question: str


@router.post("/")
def ask_assistant(payload: ChatRequest) -> dict[str, str]:
    return {"answer": ai_service.answer_learning_question(payload.question)}
