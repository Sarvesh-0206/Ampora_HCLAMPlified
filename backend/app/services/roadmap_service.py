from app.models.schemas import LearnerProfile, PersonalizedRoadmapResponse, RoadmapItem
from app.services.recommendation_service import RecommendationService


class RoadmapService:
    def __init__(self, career_paths: dict[str, list[dict]], courses: list[dict]) -> None:
        self._career_paths = career_paths
        self._recommendation = RecommendationService(courses)

    @staticmethod
    def _is_mastered(level: str | None) -> bool:
        return level in {"Intermediate", "Advanced"}

    def generate(self, profile: LearnerProfile) -> PersonalizedRoadmapResponse:
        path = self._career_paths.get(profile.career_goal)
        if not path:
            raise ValueError(f"Unsupported career goal: {profile.career_goal}")

        existing_skills = sorted(profile.skills.keys())
        weak_skills = sorted(
            skill for skill, level in profile.skills.items() if level == "Beginner"
        )
        mastered_skills = {
            skill for skill, level in profile.skills.items() if self._is_mastered(level)
        }

        missing_skills: list[str] = []
        roadmap: list[RoadmapItem] = []

        for module in path:
            skill = module["skill_to_acquire"]
            current_level = profile.skills.get(skill)
            if self._is_mastered(current_level):
                continue

            if skill not in missing_skills:
                missing_skills.append(skill)

            prerequisites = module.get("prerequisites", [])
            prerequisites_satisfied = all(prereq in mastered_skills for prereq in prerequisites)
            status = "available" if prerequisites_satisfied else "locked"
            recommended_resource = self._recommendation.recommend_course(
                profile=profile,
                target_skill=skill,
                prerequisites_satisfied=prerequisites_satisfied,
            )

            roadmap.append(
                RoadmapItem(
                    order=len(roadmap) + 1,
                    topic=module["topic"],
                    skill_to_acquire=skill,
                    recommended_resource=recommended_resource,
                    prerequisites=prerequisites,
                    reason=module["reason"],
                    suggested_project=module["suggested_project"],
                    assessment=module["assessment"],
                    status=status,
                )
            )

        skill_gaps = sorted(set(missing_skills + weak_skills))
        next_skill = next(
            (item.skill_to_acquire for item in roadmap if item.status == "available"), None
        )

        return PersonalizedRoadmapResponse(
            career_goal=profile.career_goal,
            existing_skills=existing_skills,
            missing_skills=missing_skills,
            weak_skills=weak_skills,
            skill_gaps=skill_gaps,
            recommended_next_skill=next_skill,
            roadmap=roadmap,
        )
