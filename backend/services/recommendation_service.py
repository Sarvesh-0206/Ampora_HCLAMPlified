from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from database.models import Course, Project, LearnerProfile, LearnerSkill, CareerGoal, RecommendationFeedback
from services.prerequisite_service import prerequisite_service

class RecommendationWeights:
    def __init__(
        self,
        goal_relevance: float = 0.30,
        skill_gap_match: float = 0.25,
        prerequisite_match: float = 0.20,
        difficulty_match: float = 0.15,
        preference_match: float = 0.10
    ):
        self.goal_relevance = goal_relevance
        self.skill_gap_match = skill_gap_match
        self.prerequisite_match = prerequisite_match
        self.difficulty_match = difficulty_match
        self.preference_match = preference_match

class ScoredResource:
    def __init__(
        self,
        resource: Any,
        score: float,
        breakdown: Dict[str, float],
        reasons: List[str],
        unmet_prerequisites: List[str]
    ):
        self.resource = resource
        self.score = round(score, 3)
        self.breakdown = breakdown
        self.reasons = reasons
        self.unmet_prerequisites = unmet_prerequisites

class RecommendationService:
    def __init__(self, weights: Optional[RecommendationWeights] = None):
        self.weights = weights or RecommendationWeights()

    def _calculate_goal_relevance(self, skill_id: str, goal: Optional[CareerGoal]) -> float:
        if not goal:
            return 0.5
        required = goal.required_skills or []
        for req in required:
            if req["skill_id"] == skill_id:
                return 1.0
        recommended = goal.recommended_skills or []
        for rec in recommended:
            if rec["skill_id"] == skill_id:
                return 0.75
        return 0.20

    def _calculate_skill_gap_match(self, skill_id: str, user_proficiencies: Dict[str, float], goal: Optional[CareerGoal]) -> float:
        current_prof = user_proficiencies.get(skill_id, 0.0)
        target_prof = 0.75
        if goal:
            for req in (goal.required_skills or []):
                if req["skill_id"] == skill_id:
                    target_prof = req.get("min_proficiency", 0.75)
                    break
        
        gap = max(0.0, target_prof - current_prof)
        if gap > 0.4:
            return 1.0  # High gap = high priority to teach
        elif gap > 0.15:
            return 0.75
        elif gap > 0:
            return 0.40
        else:
            return 0.10  # Already mastered

    def _calculate_prereq_match(self, skill_id: str, user_proficiencies: Dict[str, float]) -> Tuple[float, List[str]]:
        is_met, missing = prerequisite_service.are_prerequisites_met(skill_id, user_proficiencies)
        if is_met:
            return 1.0, []
        # Partial score if missing only 1 vs multiple
        ratio = max(0.0, 1.0 - (0.4 * len(missing)))
        return ratio, missing

    def _calculate_difficulty_match(self, difficulty: str, current_prof: float) -> float:
        diff_str = (difficulty or "Beginner").lower()
        if current_prof < 0.35:
            return 1.0 if diff_str == "beginner" else (0.5 if diff_str == "intermediate" else 0.1)
        elif current_prof < 0.70:
            return 1.0 if diff_str == "intermediate" else (0.7 if diff_str == "beginner" else 0.4)
        else:
            return 1.0 if diff_str == "advanced" else (0.6 if diff_str == "intermediate" else 0.2)

    def _calculate_preference_match(self, learning_type: str, user_pref: str) -> float:
        pref_str = (user_pref or "Mixed").lower()
        type_str = (learning_type or "").lower()
        if pref_str == "mixed":
            return 0.90
        if pref_str in type_str:
            return 1.0
        return 0.50

    def rank_courses_for_user(
        self,
        db: Session,
        user_id: str,
        courses: List[Course],
        limit: int = 10
    ) -> List[ScoredResource]:
        profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == user_id).first()
        goal = db.query(CareerGoal).filter(CareerGoal.id == profile.career_goal_id).first() if profile and profile.career_goal_id else None
        
        # Load user skills
        user_skills = db.query(LearnerSkill).filter(LearnerSkill.user_id == user_id).all()
        user_proficiencies = {s.skill_id: s.proficiency for s in user_skills}
        
        # Load user negative feedback to downrank rejected materials
        feedbacks = db.query(RecommendationFeedback).filter(
            RecommendationFeedback.user_id == user_id,
            RecommendationFeedback.is_helpful == False
        ).all()
        disliked_resources = {f.resource_id: f.reason for f in feedbacks}

        scored_list: List[ScoredResource] = []

        for course in courses:
            current_prof = user_proficiencies.get(course.skill_id, 0.0)
            
            s_goal = self._calculate_goal_relevance(course.skill_id, goal)
            s_gap = self._calculate_skill_gap_match(course.skill_id, user_proficiencies, goal)
            s_prereq, missing_prereqs = self._calculate_prereq_match(course.skill_id, user_proficiencies)
            s_diff = self._calculate_difficulty_match(course.difficulty, current_prof)
            s_pref = self._calculate_preference_match(course.learning_type, profile.learning_preference if profile else "Mixed")

            total_score = (
                self.weights.goal_relevance * s_goal +
                self.weights.skill_gap_match * s_gap +
                self.weights.prerequisite_match * s_prereq +
                self.weights.difficulty_match * s_diff +
                self.weights.preference_match * s_pref
            )

            # Apply feedback penalty if user disliked this resource
            if course.id in disliked_resources:
                total_score *= 0.50

            reasons = []
            if s_goal >= 0.75:
                reasons.append(f"Directly required for your target goal: {goal.title if goal else 'Career'}")
            if s_gap >= 0.75:
                reasons.append(f"Addresses an active skill gap ({int(current_prof*100)}% current vs required)")
            if s_prereq == 1.0:
                reasons.append("All prerequisites are satisfied")
            elif missing_prereqs:
                reasons.append(f"Prerequisite attention required: {', '.join(missing_prereqs)}")
            if s_diff >= 0.8:
                reasons.append(f"Difficulty level '{course.difficulty}' matches your current mastery")
            if s_pref >= 0.8:
                reasons.append(f"Matches your '{profile.learning_preference if profile else 'preferred'}' learning format")

            breakdown = {
                "goal_relevance": round(s_goal, 2),
                "skill_gap_match": round(s_gap, 2),
                "prerequisite_match": round(s_prereq, 2),
                "difficulty_match": round(s_diff, 2),
                "preference_match": round(s_pref, 2)
            }

            scored_list.append(ScoredResource(
                resource=course,
                score=total_score,
                breakdown=breakdown,
                reasons=reasons,
                unmet_prerequisites=missing_prereqs
            ))

        scored_list.sort(key=lambda x: x.score, reverse=True)
        return scored_list[:limit]

recommendation_service = RecommendationService()
