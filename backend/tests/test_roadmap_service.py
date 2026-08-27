from app.models.schemas import LearnerProfile
from app.services.ai_service import ai_service


def test_generate_roadmap_filters_mastered_skills_and_detects_gaps() -> None:
    profile = LearnerProfile(
        name="Alex",
        career_goal="Machine Learning Engineer",
        skills={"Python": "Intermediate", "Statistics": "Beginner"},
        experience_level="Intermediate",
        completed_courses=["Python Basics"],
        interests=["Artificial Intelligence", "Machine Learning"],
        learning_preference=["Projects", "Videos"],
        weekly_study_hours=10,
    )

    response = ai_service.generate_personalized_roadmap(profile)

    assert response.career_goal == "Machine Learning Engineer"
    assert "Python" in response.existing_skills
    assert "Statistics" in response.weak_skills
    assert "Statistics" in response.skill_gaps
    assert "NumPy" in response.skill_gaps
    assert "Pandas" in response.skill_gaps
    assert all(item.skill_to_acquire != "Python" for item in response.roadmap)


def test_first_skill_is_available_with_satisfied_prerequisite() -> None:
    profile = LearnerProfile(
        career_goal="Machine Learning Engineer",
        skills={"Python": "Advanced"},
        experience_level="Intermediate",
        learning_preference=["Videos"],
        weekly_study_hours=8,
    )

    response = ai_service.generate_personalized_roadmap(profile)
    assert response.roadmap[0].skill_to_acquire == "NumPy"
    assert response.roadmap[0].status == "available"
    assert response.recommended_next_skill == "NumPy"
