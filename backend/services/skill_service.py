from typing import Dict, List, Any, Tuple
from sqlalchemy.orm import Session
from database.models import User, LearnerProfile, Skill, LearnerSkill, CareerGoal
from schemas.skill import SkillGapItem, SkillGapAnalysisResponse

PROFICIENCY_MAP = {
    "beginner": 0.25,
    "intermediate": 0.50,
    "advanced": 0.75,
    "expert": 1.00
}

class SkillService:
    @staticmethod
    def get_user_proficiencies(db: Session, user_id: str) -> Dict[str, float]:
        skills = db.query(LearnerSkill).filter(LearnerSkill.user_id == user_id).all()
        return {s.skill_id: s.proficiency for s in skills}

    @staticmethod
    def calculate_readiness_score(goal_requirements: List[Dict[str, Any]], user_proficiencies: Dict[str, float]) -> float:
        """
        Calculates the weighted career readiness percentage (0.0 to 100.0%).
        Formula: Sum( min(1.0, user_prof / min_req) * weight ) / total_weights * 100
        """
        if not goal_requirements:
            return 0.0
        
        total_weight = 0.0
        weighted_sum = 0.0

        for req in goal_requirements:
            skill_id = req["skill_id"]
            min_prof = req.get("min_proficiency", 0.7)
            weight = req.get("weight", 1.0)
            user_prof = user_proficiencies.get(skill_id, 0.0)

            ratio = min(1.0, user_prof / min_prof) if min_prof > 0 else 1.0
            weighted_sum += ratio * weight
            total_weight += weight

        if total_weight == 0:
            return 0.0
        
        return round((weighted_sum / total_weight) * 100.0, 1)

    def analyze_skill_gaps(self, db: Session, user_id: str, goal_id: str) -> SkillGapAnalysisResponse:
        goal = db.query(CareerGoal).filter(CareerGoal.id == goal_id).first()
        if not goal:
            raise ValueError(f"Career goal '{goal_id}' not found")
        
        user_proficiencies = self.get_user_proficiencies(db, user_id)
        all_skills = {s.id: s for s in db.query(Skill).all()}

        strong_skills: List[SkillGapItem] = []
        improving_skills: List[SkillGapItem] = []
        critical_gaps: List[SkillGapItem] = []

        required_skills = goal.required_skills or []
        for req in required_skills:
            skill_id = req["skill_id"]
            min_req = req.get("min_proficiency", 0.70)
            weight = req.get("weight", 0.1)
            user_prof = user_proficiencies.get(skill_id, 0.0)
            gap = max(0.0, min_req - user_prof)

            skill_obj = all_skills.get(skill_id)
            skill_name = skill_obj.name if skill_obj else skill_id
            category = skill_obj.category if skill_obj else "General"

            item = SkillGapItem(
                skill_id=skill_id,
                skill_name=skill_name,
                category=category,
                user_proficiency=user_prof,
                required_proficiency=min_req,
                gap=round(gap, 2),
                status="STRONG" if user_prof >= min_req else ("IMPROVING" if user_prof >= 0.35 else "CRITICAL_GAP"),
                weight=weight
            )

            if item.status == "STRONG":
                strong_skills.append(item)
            elif item.status == "IMPROVING":
                improving_skills.append(item)
            else:
                critical_gaps.append(item)

        recommended_items: List[SkillGapItem] = []
        for rec in (goal.recommended_skills or []):
            skill_id = rec["skill_id"]
            user_prof = user_proficiencies.get(skill_id, 0.0)
            skill_obj = all_skills.get(skill_id)
            recommended_items.append(SkillGapItem(
                skill_id=skill_id,
                skill_name=skill_obj.name if skill_obj else skill_id,
                category=skill_obj.category if skill_obj else "General",
                user_proficiency=user_prof,
                required_proficiency=rec.get("min_proficiency", 0.5),
                gap=max(0.0, rec.get("min_proficiency", 0.5) - user_prof),
                status="RECOMMENDED",
                weight=rec.get("weight", 0.05)
            ))

        readiness = self.calculate_readiness_score(required_skills, user_proficiencies)

        return SkillGapAnalysisResponse(
            goal_id=goal.id,
            goal_title=goal.title,
            readiness_score=readiness,
            strong_skills=strong_skills,
            improving_skills=improving_skills,
            critical_gaps=critical_gaps,
            recommended_skills=recommended_items
        )

skill_service = SkillService()
