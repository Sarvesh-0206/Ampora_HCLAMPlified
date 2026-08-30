import uuid
import datetime
from typing import Dict, List, Any, Optional
from sqlalchemy.orm import Session
from database.models import User, LearnerProfile, Skill, LearnerSkill, CareerGoal, Course, Project, Assessment, Roadmap, RoadmapItem
from schemas.roadmap import (
    RoadmapResponse, RoadmapItemResponse, CourseSummary, ProjectSummary,
    AssessmentSummary, NextBestActionResponse, WhatIfResponse
)
from services.skill_service import skill_service
from services.prerequisite_service import prerequisite_service
from services.recommendation_service import recommendation_service
from services.ai_service import ai_service

class RoadmapService:
    def generate_personalized_roadmap(
        self,
        db: Session,
        user_id: str,
        career_goal_id: str,
        pace_hours_per_day: float = 2.0
    ) -> Roadmap:
        goal = db.query(CareerGoal).filter(CareerGoal.id == career_goal_id).first()
        if not goal:
            raise ValueError(f"Career goal '{career_goal_id}' not found")
        
        user_proficiencies = skill_service.get_user_proficiencies(db, user_id)
        all_skills = {s.id: s for s in db.query(Skill).all()}
        all_courses = db.query(Course).all()
        all_projects = db.query(Project).all()
        all_assessments = db.query(Assessment).all()

        # Get list of required skill IDs
        required_skill_ids = [r["skill_id"] for r in (goal.required_skills or [])]
        
        # Sort skills by prerequisite topological order
        ordered_skill_ids = prerequisite_service.topological_sort_skills(required_skill_ids)

        # Deactivate any previous roadmaps
        db.query(Roadmap).filter(Roadmap.user_id == user_id).update({"status": "ARCHIVED"})

        total_hours = 0.0
        roadmap = Roadmap(
            id=str(uuid.uuid4()),
            user_id=user_id,
            career_goal_id=career_goal_id,
            pace_hours_per_day=pace_hours_per_day,
            status="ACTIVE"
        )
        db.add(roadmap)
        db.flush()

        has_set_current = False

        for idx, skill_id in enumerate(ordered_skill_ids):
            user_prof = user_proficiencies.get(skill_id, 0.0)
            skill_obj = all_skills.get(skill_id)
            skill_name = skill_obj.name if skill_obj else skill_id
            
            # Find best course for this skill
            skill_courses = [c for c in all_courses if c.skill_id == skill_id]
            best_course = skill_courses[0] if skill_courses else None
            if skill_courses:
                scored = recommendation_service.rank_courses_for_user(db, user_id, skill_courses, limit=1)
                if scored:
                    best_course = scored[0].resource

            # Find matching project and assessment
            matched_project = next((p for p in all_projects if p.skill_id == skill_id), None)
            matched_assessment = next((a for a in all_assessments if a.skill_id == skill_id), None)

            # Determine Node Status
            prereqs_met, missing = prerequisite_service.are_prerequisites_met(skill_id, user_proficiencies)
            
            if user_prof >= 0.70:
                node_status = "COMPLETED"
                reason = f"Mastered with {int(user_prof*100)}% verified proficiency."
            elif prereqs_met:
                if not has_set_current:
                    node_status = "CURRENT"
                    has_set_current = True
                    reason = f"Primary active milestone. Addresses {int((0.75 - user_prof)*100)}% skill gap."
                else:
                    node_status = "UNLOCKED"
                    reason = "Prerequisites satisfied. Available to begin next."
            else:
                node_status = "LOCKED"
                missing_names = [all_skills.get(m, m).name if hasattr(all_skills.get(m), 'name') else m for m in missing]
                reason = f"Locked. Requires completing: {', '.join(missing_names)}."

            est_hours = best_course.duration_hours if best_course else 20.0
            total_hours += est_hours

            db.add(RoadmapItem(
                id=str(uuid.uuid4()),
                roadmap_id=roadmap.id,
                skill_id=skill_id,
                course_id=best_course.id if best_course else None,
                project_id=matched_project.id if matched_project else None,
                assessment_id=matched_assessment.id if matched_assessment else None,
                title=best_course.title if best_course else f"{skill_name} Mastery",
                description=best_course.description if best_course else f"Comprehensive roadmap module for {skill_name}.",
                order_index=idx,
                status=node_status,
                reason=reason,
                estimated_hours=est_hours
            ))

        roadmap.total_estimated_hours = total_hours
        db.commit()
        return roadmap

    def get_roadmap_response(self, db: Session, user_id: str) -> Optional[RoadmapResponse]:
        roadmap = db.query(Roadmap).filter(
            Roadmap.user_id == user_id,
            Roadmap.status == "ACTIVE"
        ).first()

        if not roadmap:
            return None
        
        goal = db.query(CareerGoal).filter(CareerGoal.id == roadmap.career_goal_id).first()
        all_skills = {s.id: s for s in db.query(Skill).all()}
        all_courses = {c.id: c for c in db.query(Course).all()}
        all_projects = {p.id: p for p in db.query(Project).all()}
        all_assessments = {a.id: a for a in db.query(Assessment).all()}

        items_resp: List[RoadmapItemResponse] = []
        completed_count = 0
        current_item: Optional[RoadmapItem] = None

        for item in roadmap.items:
            skill_obj = all_skills.get(item.skill_id)
            course_obj = all_courses.get(item.course_id)
            proj_obj = all_projects.get(item.project_id)
            ass_obj = all_assessments.get(item.assessment_id)

            if item.status == "COMPLETED":
                completed_count += 1
            if item.status == "CURRENT":
                current_item = item

            course_summary = CourseSummary(
                id=course_obj.id,
                title=course_obj.title,
                source=course_obj.source,
                url=course_obj.url,
                difficulty=course_obj.difficulty,
                duration_hours=course_obj.duration_hours,
                rating=course_obj.rating,
                learning_type=course_obj.learning_type
            ) if course_obj else None

            project_summary = ProjectSummary(
                id=proj_obj.id,
                title=proj_obj.title,
                difficulty=proj_obj.difficulty,
                estimated_hours=proj_obj.estimated_hours,
                description=proj_obj.description or "",
                deliverables=proj_obj.deliverables or []
            ) if proj_obj else None

            assessment_summary = AssessmentSummary(
                id=ass_obj.id,
                title=ass_obj.title,
                passing_score=ass_obj.passing_score,
                question_count=len(ass_obj.questions or [])
            ) if ass_obj else None

            prereqs = prerequisite_service.get_prerequisites(item.skill_id)

            items_resp.append(RoadmapItemResponse(
                id=item.id,
                skill_id=item.skill_id,
                skill_name=skill_obj.name if skill_obj else item.skill_id,
                category=skill_obj.category if skill_obj else "General",
                title=item.title,
                description=item.description or "",
                order_index=item.order_index,
                status=item.status,
                reason=item.reason or "",
                estimated_hours=item.estimated_hours,
                course=course_summary,
                project=project_summary,
                assessment=assessment_summary,
                prerequisites=prereqs
            ))

        # Build Next Best Action hero
        next_best_action = None
        if current_item:
            c_skill = all_skills.get(current_item.skill_id)
            c_name = c_skill.name if c_skill else current_item.skill_id
            c_course = all_courses.get(current_item.course_id)
            
            next_best_action = NextBestActionResponse(
                skill_id=current_item.skill_id,
                skill_name=c_name,
                action_type="TAKE_ASSESSMENT" if current_item.assessment_id else "START_COURSE",
                title=f"Complete {c_name} Diagnostic Assessment" if current_item.assessment_id else f"Study {current_item.title}",
                estimated_minutes=30 if current_item.assessment_id else int(current_item.estimated_hours * 60),
                reason=f"Completing this active milestone unlocks subsequent modules in your {goal.title if goal else 'target'} path.",
                unlock_target="Machine Learning Fundamentals" if current_item.skill_id == "statistics" else "Next Career Milestone",
                resource_url=c_course.url if c_course else None,
                assessment_id=current_item.assessment_id
            )

        pace = max(0.5, roadmap.pace_hours_per_day)
        remaining_hours = sum(i.estimated_hours for i in roadmap.items if i.status != "COMPLETED")
        est_days = int(remaining_hours / pace) if pace > 0 else 60

        return RoadmapResponse(
            id=roadmap.id,
            career_goal_id=roadmap.career_goal_id,
            career_goal_title=goal.title if goal else "Custom Goal",
            total_estimated_hours=roadmap.total_estimated_hours,
            pace_hours_per_day=roadmap.pace_hours_per_day,
            estimated_days_to_complete=est_days,
            completed_milestones=completed_count,
            total_milestones=len(roadmap.items),
            items=items_resp,
            next_best_action=next_best_action
        )

    def generate_what_if_analysis(self, db: Session, user_id: str, alternate_goal_id: str) -> WhatIfResponse:
        current_profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == user_id).first()
        current_goal = db.query(CareerGoal).filter(CareerGoal.id == current_profile.career_goal_id).first() if current_profile else None
        alt_goal = db.query(CareerGoal).filter(CareerGoal.id == alternate_goal_id).first()
        
        if not alt_goal:
            raise ValueError(f"Alternate career goal '{alternate_goal_id}' not found")

        user_proficiencies = skill_service.get_user_proficiencies(db, user_id)
        all_skills = {s.id: s for s in db.query(Skill).all()}
        all_courses = db.query(Course).all()

        current_readiness = current_profile.readiness_score if current_profile else 0.0
        alt_readiness = skill_service.calculate_readiness_score(alt_goal.required_skills or [], user_proficiencies)

        alt_required_ids = [r["skill_id"] for r in (alt_goal.required_skills or [])]
        cur_required_ids = [r["skill_id"] for r in (current_goal.required_skills or [])] if current_goal else []

        transferable = [all_skills[s].name for s in alt_required_ids if s in cur_required_ids and s in all_skills]
        new_skills = [all_skills[s].name for s in alt_required_ids if s not in cur_required_ids and s in all_skills]

        # Projected items
        ordered_ids = prerequisite_service.topological_sort_skills(alt_required_ids)
        projected_items: List[RoadmapItemResponse] = []

        for idx, skill_id in enumerate(ordered_ids):
            user_prof = user_proficiencies.get(skill_id, 0.0)
            skill_obj = all_skills.get(skill_id)
            skill_name = skill_obj.name if skill_obj else skill_id
            
            skill_courses = [c for c in all_courses if c.skill_id == skill_id]
            best_c = skill_courses[0] if skill_courses else None

            prereqs_met, missing = prerequisite_service.are_prerequisites_met(skill_id, user_proficiencies)
            req = next((r for r in (alt_goal.required_skills or []) if r.get("skill_id") == skill_id), None)
            min_prof = (req or {}).get("min_proficiency", 0.70)
            status = "COMPLETED" if user_prof >= min_prof else ("UNLOCKED" if prereqs_met else "LOCKED")
            missing_names = [all_skills[m].name if m in all_skills else m for m in missing]
            if status == "COMPLETED":
                reason = f"You already have {int(user_prof * 100)}% proficiency (target {int(min_prof * 100)}%)."
            elif status == "UNLOCKED":
                reason = f"Prerequisites are met. Current proficiency {int(user_prof * 100)}% vs {int(min_prof * 100)}% required."
            else:
                reason = f"Locked until you raise: {', '.join(missing_names) or 'listed prerequisites'}."

            projected_items.append(RoadmapItemResponse(
                id=f"proj-{skill_id}",
                skill_id=skill_id,
                skill_name=skill_name,
                category=skill_obj.category if skill_obj else "General",
                title=best_c.title if best_c else f"{skill_name} Essentials",
                description=best_c.description if best_c else "",
                order_index=idx,
                status=status,
                reason=reason,
                estimated_hours=best_c.duration_hours if best_c else 20.0,
                prerequisites=prerequisite_service.get_prerequisites(skill_id)
            ))

        return WhatIfResponse(
            current_goal_title=current_goal.title if current_goal else "Current Path",
            current_readiness_score=current_readiness,
            alternate_goal_id=alt_goal.id,
            alternate_goal_title=alt_goal.title,
            alternate_readiness_score=alt_readiness,
            transferable_skills=transferable,
            new_skills_required=new_skills,
            projected_roadmap_items=projected_items
        )

roadmap_service = RoadmapService()
