from app.models.schemas import LearnerProfile, RecommendedResource
from app.services.embedding_service import EmbeddingService


class RecommendationService:
    def __init__(self, courses: list[dict]) -> None:
        self._courses = courses
        self._embedding = EmbeddingService()

    def recommend_course(
        self,
        profile: LearnerProfile,
        target_skill: str,
        prerequisites_satisfied: bool,
    ) -> RecommendedResource | None:
        preferences = set(profile.learning_preference)
        matched = []

        for course in self._courses:
            skills = course.get("skills", [])
            if target_skill not in skills:
                continue

            if not prerequisites_satisfied:
                continue

            relevance = self._embedding.relevance_score(
                f"{course.get('title', '')} {' '.join(skills)}",
                [profile.career_goal, target_skill, *profile.interests],
            )

            score = relevance * 5
            if course.get("format") in preferences:
                score += 4
            if course.get("difficulty") == profile.experience_level:
                score += 3
            if course.get("estimated_hours", 0) <= profile.weekly_study_hours * 2:
                score += 2

            matched.append((score, course))

        if not matched:
            return None

        _, best_course = max(matched, key=lambda item: item[0])
        return RecommendedResource(
            title=best_course["title"],
            difficulty=best_course["difficulty"],
            format=best_course["format"],
            estimated_hours=best_course["estimated_hours"],
        )
