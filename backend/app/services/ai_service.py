import json
from functools import lru_cache
from pathlib import Path

from app.models.schemas import LearnerProfile, PersonalizedRoadmapResponse
from app.services.roadmap_service import RoadmapService


class AIService:
    def __init__(self, roadmap_service: RoadmapService) -> None:
        self._roadmap_service = roadmap_service

    def generate_personalized_roadmap(
        self, profile: LearnerProfile
    ) -> PersonalizedRoadmapResponse:
        return self._roadmap_service.generate(profile)

    @staticmethod
    def answer_learning_question(question: str) -> str:
        return (
            "Phase 1 chatbot prototype is active. "
            f"You asked: '{question}'. The full conversational assistant "
            "will be expanded in the next phases."
        )


@lru_cache(maxsize=1)
def _load_data() -> tuple[dict[str, list[dict]], list[dict]]:
    root = Path(__file__).resolve().parents[3]
    career_paths_file = root / "data" / "career_paths.json"
    courses_file = root / "data" / "courses.json"

    with career_paths_file.open("r", encoding="utf-8") as file:
        career_paths = json.load(file)

    with courses_file.open("r", encoding="utf-8") as file:
        courses = json.load(file)

    return career_paths, courses


career_paths_data, courses_data = _load_data()
ai_service = AIService(
    roadmap_service=RoadmapService(career_paths=career_paths_data, courses=courses_data)
)
