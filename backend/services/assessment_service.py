import uuid
import datetime
from typing import Dict, List, Any, Tuple
from sqlalchemy.orm import Session
from database.models import User, LearnerProfile, Skill, LearnerSkill, CareerGoal, Assessment, AssessmentResult, Roadmap, RoadmapItem
from schemas.assessment import AssessmentDetailResponse, QuestionResponse, AssessmentSubmitResponse, QuestionResultDetail
from services.skill_service import skill_service
from services.prerequisite_service import prerequisite_service

class AssessmentService:
    def get_assessment(self, db: Session, assessment_id: str) -> AssessmentDetailResponse:
        assessment = db.query(Assessment).filter(Assessment.id == assessment_id).first()
        if not assessment:
            raise ValueError(f"Assessment '{assessment_id}' not found")
        
        skill = db.query(Skill).filter(Skill.id == assessment.skill_id).first()
        skill_name = skill.name if skill else assessment.skill_id

        # Hide correct answers from client
        client_questions = []
        for q in (assessment.questions or []):
            client_questions.append(QuestionResponse(
                id=q["id"],
                question=q["question"],
                options=q["options"]
            ))

        return AssessmentDetailResponse(
            id=assessment.id,
            skill_id=assessment.skill_id,
            skill_name=skill_name,
            title=assessment.title,
            description=assessment.description or "",
            passing_score=assessment.passing_score,
            questions=client_questions
        )

    def submit_assessment(
        self,
        db: Session,
        user_id: str,
        assessment_id: str,
        submitted_answers: Dict[str, int]
    ) -> AssessmentSubmitResponse:
        assessment = db.query(Assessment).filter(Assessment.id == assessment_id).first()
        if not assessment:
            raise ValueError(f"Assessment '{assessment_id}' not found")
        
        questions = assessment.questions or []
        if not questions:
            raise ValueError("Assessment has no questions configured")

        correct_count = 0
        details: List[QuestionResultDetail] = []

        for q in questions:
            q_id = q["id"]
            user_choice = submitted_answers.get(q_id, -1)
            correct_choice = q.get("correct_index", 0)
            is_correct = (user_choice == correct_choice)
            if is_correct:
                correct_count += 1
            
            details.append(QuestionResultDetail(
                question_id=q_id,
                question=q["question"],
                user_answer=user_choice,
                correct_answer=correct_choice,
                is_correct=is_correct,
                explanation=q.get("explanation", "")
            ))

        score_pct = round((correct_count / len(questions)) * 100.0, 1)
        passed = (score_pct >= assessment.passing_score)

        # Get existing skill proficiency
        learner_skill = db.query(LearnerSkill).filter(
            LearnerSkill.user_id == user_id,
            LearnerSkill.skill_id == assessment.skill_id
        ).first()

        prev_prof = learner_skill.proficiency if learner_skill else 0.0
        new_prof = prev_prof

        unlocked_skills: List[str] = []
        recommendation_text = ""

        # Update proficiency if passed or high score
        if passed:
            # Map score to proficiency: e.g. 80% -> 0.85, 100% -> 0.95
            new_prof = max(prev_prof, min(1.0, 0.50 + (score_pct / 200.0)))
            if not learner_skill:
                learner_skill = LearnerSkill(
                    id=str(uuid.uuid4()),
                    user_id=user_id,
                    skill_id=assessment.skill_id,
                    proficiency=new_prof,
                    verified_by_assessment=True
                )
                db.add(learner_skill)
            else:
                learner_skill.proficiency = new_prof
                learner_skill.verified_by_assessment = True
                learner_skill.last_updated = datetime.datetime.utcnow()
            
            recommendation_text = f"Outstanding! You demonstrated {int(score_pct)}% mastery. You are ready to advance to higher-level concepts."
        else:
            new_prof = max(prev_prof, 0.40)
            recommendation_text = f"You scored {int(score_pct)}%. Review foundational topics before re-attempting."

        # Save result record
        result = AssessmentResult(
            id=str(uuid.uuid4()),
            user_id=user_id,
            assessment_id=assessment.id,
            skill_id=assessment.skill_id,
            score=score_pct,
            passed=passed,
            answers=submitted_answers
        )
        db.add(result)
        db.flush()

        # Recalculate AI Career Readiness Score
        profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == user_id).first()
        prev_readiness = profile.readiness_score if profile else 0.0
        new_readiness = prev_readiness

        if profile and profile.career_goal_id:
            goal = db.query(CareerGoal).filter(CareerGoal.id == profile.career_goal_id).first()
            if goal:
                all_prof = skill_service.get_user_proficiencies(db, user_id)
                new_readiness = skill_service.calculate_readiness_score(goal.required_skills or [], all_prof)
                profile.readiness_score = new_readiness

                # Check for newly unlocked skills
                target_skill_ids = [r["skill_id"] for r in (goal.required_skills or [])]
                unlocked_skills = prerequisite_service.find_newly_unlocked_skills(
                    assessment.skill_id,
                    all_prof,
                    target_skill_ids
                )

        # Update active roadmap items
        active_roadmap = db.query(Roadmap).filter(
            Roadmap.user_id == user_id,
            Roadmap.status == "ACTIVE"
        ).first()

        if active_roadmap and passed:
            for item in active_roadmap.items:
                if item.skill_id == assessment.skill_id:
                    item.status = "COMPLETED"
                elif item.skill_id in unlocked_skills and item.status == "LOCKED":
                    item.status = "UNLOCKED"
            
            # Find next item to promote to CURRENT
            has_current = any(i.status == "CURRENT" for i in active_roadmap.items)
            if not has_current:
                for item in active_roadmap.items:
                    if item.status == "UNLOCKED":
                        item.status = "CURRENT"
                        break

        db.commit()

        return AssessmentSubmitResponse(
            assessment_id=assessment.id,
            skill_id=assessment.skill_id,
            score=score_pct,
            passed=passed,
            previous_proficiency=round(prev_prof, 2),
            new_proficiency=round(new_prof, 2),
            unlocked_skills=unlocked_skills,
            recommendation=recommendation_text,
            readiness_score_change=round(new_readiness - prev_readiness, 1),
            new_readiness_score=new_readiness,
            details=details
        )

assessment_service = AssessmentService()
