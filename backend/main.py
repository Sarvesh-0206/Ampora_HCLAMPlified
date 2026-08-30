import uuid
import datetime
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, Depends, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from config import settings
from database.session import get_db, engine, Base
from database.models import (
    User, LearnerProfile, Skill, LearnerSkill, CareerGoal, Course,
    Project, Assessment, AssessmentResult, Roadmap, RoadmapItem, ChatMessage, RecommendationFeedback
)
from database.seed import init_and_seed_db
from schemas.auth import UserRegister, UserLogin, TokenResponse
from schemas.profile import OnboardingRequest, ProfileResponse
from schemas.skill import SkillGapAnalysisResponse, SkillProficiencyUpdate
from schemas.roadmap import RoadmapResponse, RoadmapPaceUpdate, WhatIfRequest, WhatIfResponse
from schemas.assessment import AssessmentDetailResponse, AssessmentSubmitRequest, AssessmentSubmitResponse
from schemas.chat import ChatMessageRequest, ChatMessageResponse, ChatHistoryResponse
from schemas.feedback import RecommendationFeedbackCreate, FeedbackResponse
from services.auth_service import create_access_token, get_current_user
from services.skill_service import skill_service, PROFICIENCY_MAP
from services.prerequisite_service import prerequisite_service
from services.recommendation_service import recommendation_service
from services.roadmap_service import roadmap_service
from services.assessment_service import assessment_service
from services.embedding_service import embedding_service
from services.ai_service import ai_service

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="AI-Powered Personalized Learning Path Recommender API"
)

# CORS middleware for local frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup_event():
    init_and_seed_db()

# ----------------- AUTHENTICATION ROUTES ----------------- #

@app.post("/api/auth/register", response_model=TokenResponse)
def register(req: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == req.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    user = User(
        id=user_id,
        email=req.email,
        full_name=req.full_name or req.email.split("@")[0],
        hashed_password="mock_hashed_password"
    )
    db.add(user)
    db.commit()

    token = create_access_token({"sub": user.id, "email": user.email})
    return TokenResponse(
        access_token=token,
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        has_profile=False
    )

@app.post("/api/auth/login", response_model=TokenResponse)
def login(req: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if not user:
        # Create user automatically for seamless demo / firebase login
        user_id = str(uuid.uuid4())
        user = User(
            id=user_id,
            email=req.email,
            full_name=req.email.split("@")[0]
        )
        db.add(user)
        db.commit()

    token = create_access_token({"sub": user.id, "email": user.email})
    has_profile = user.profile is not None and user.profile.career_goal_id is not None
    return TokenResponse(
        access_token=token,
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        has_profile=has_profile
    )

@app.post("/api/auth/demo-login", response_model=TokenResponse)
def demo_login(db: Session = Depends(get_db)):
    """1-Click Instant Demo Login for Hackathon Judges (Alex Morgan - ML Engineer)"""
    demo_user = db.query(User).filter(User.id == settings.DEMO_USER_ID).first()
    if not demo_user:
        init_and_seed_db()
        demo_user = db.query(User).filter(User.id == settings.DEMO_USER_ID).first()
    
    token = create_access_token({"sub": demo_user.id, "email": demo_user.email})
    return TokenResponse(
        access_token=token,
        user_id=demo_user.id,
        email=demo_user.email,
        full_name=demo_user.full_name,
        has_profile=True
    )

# ----------------- LEARNER PROFILE & ONBOARDING ----------------- #

@app.get("/api/career-goals")
def get_career_goals(db: Session = Depends(get_db)):
    return db.query(CareerGoal).all()

@app.get("/api/profile", response_model=ProfileResponse)
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == current_user.id).first()
    goal = db.query(CareerGoal).filter(CareerGoal.id == profile.career_goal_id).first() if profile and profile.career_goal_id else None
    
    return ProfileResponse(
        user_id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        streak_days=current_user.streak_days,
        career_goal_id=profile.career_goal_id if profile else None,
        career_goal_title=goal.title if goal else None,
        custom_goal=profile.custom_goal if profile else None,
        previous_experience=profile.previous_experience if profile else None,
        interests=profile.interests if profile and profile.interests else [],
        learning_preference=profile.learning_preference if profile else "Mixed",
        available_hours_per_day=profile.available_hours_per_day if profile else 2.0,
        readiness_score=profile.readiness_score if profile else 0.0
    )

@app.post("/api/onboarding", response_model=RoadmapResponse)
def submit_onboarding(
    req: OnboardingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == current_user.id).first()
    if not profile:
        profile = LearnerProfile(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            career_goal_id=req.career_goal_id,
            custom_goal=req.custom_goal,
            previous_experience=req.previous_experience,
            interests=req.interests,
            learning_preference=req.learning_preference,
            available_hours_per_day=req.available_hours_per_day
        )
        db.add(profile)
    else:
        profile.career_goal_id = req.career_goal_id
        profile.custom_goal = req.custom_goal
        profile.previous_experience = req.previous_experience
        profile.interests = req.interests
        profile.learning_preference = req.learning_preference
        profile.available_hours_per_day = req.available_hours_per_day

    # Save initial skills
    db.query(LearnerSkill).filter(LearnerSkill.user_id == current_user.id).delete()
    for s in req.skills:
        prof_val = PROFICIENCY_MAP.get(s.proficiency_level.lower(), 0.25)
        db.add(LearnerSkill(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            skill_id=s.skill_id,
            proficiency=prof_val,
            verified_by_assessment=False
        ))

    db.flush()

    # Calculate initial readiness score
    goal = db.query(CareerGoal).filter(CareerGoal.id == req.career_goal_id).first()
    if goal:
        user_prof = skill_service.get_user_proficiencies(db, current_user.id)
        readiness = skill_service.calculate_readiness_score(goal.required_skills or [], user_prof)
        profile.readiness_score = readiness

    # Generate personalized roadmap
    roadmap_service.generate_personalized_roadmap(
        db,
        current_user.id,
        req.career_goal_id,
        req.available_hours_per_day
    )

    db.commit()
    return roadmap_service.get_roadmap_response(db, current_user.id)

# ----------------- SKILLS & GAP ANALYSIS ----------------- #

@app.get("/api/skills")
def get_all_skills(db: Session = Depends(get_db)):
    return db.query(Skill).all()

@app.get("/api/skills/gaps", response_model=SkillGapAnalysisResponse)
def get_skill_gaps(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == current_user.id).first()
    if not profile or not profile.career_goal_id:
        raise HTTPException(status_code=400, detail="User has not selected a career goal")
    
    return skill_service.analyze_skill_gaps(db, current_user.id, profile.career_goal_id)

@app.post("/api/skills/proficiency")
def update_skill_proficiency(
    req: SkillProficiencyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    skill = db.query(LearnerSkill).filter(
        LearnerSkill.user_id == current_user.id,
        LearnerSkill.skill_id == req.skill_id
    ).first()

    if not skill:
        skill = LearnerSkill(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            skill_id=req.skill_id,
            proficiency=req.proficiency
        )
        db.add(skill)
    else:
        skill.proficiency = req.proficiency
        skill.last_updated = datetime.datetime.utcnow()

    db.commit()
    return {"status": "success", "skill_id": req.skill_id, "new_proficiency": req.proficiency}

# ----------------- ROADMAP & WHAT-IF ----------------- #

@app.get("/api/roadmap", response_model=RoadmapResponse)
def get_roadmap(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    resp = roadmap_service.get_roadmap_response(db, current_user.id)
    if not resp:
        profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == current_user.id).first()
        if profile and profile.career_goal_id:
            roadmap_service.generate_personalized_roadmap(db, current_user.id, profile.career_goal_id)
            resp = roadmap_service.get_roadmap_response(db, current_user.id)
        else:
            raise HTTPException(status_code=404, detail="No active roadmap found. Complete onboarding first.")
    return resp

@app.post("/api/roadmap/pacing", response_model=RoadmapResponse)
def update_pacing(
    req: RoadmapPaceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    active_roadmap = db.query(Roadmap).filter(
        Roadmap.user_id == current_user.id,
        Roadmap.status == "ACTIVE"
    ).first()
    if active_roadmap:
        active_roadmap.pace_hours_per_day = req.pace_hours_per_day
        db.commit()
    return roadmap_service.get_roadmap_response(db, current_user.id)

@app.post("/api/roadmap/what-if", response_model=WhatIfResponse)
def what_if_analysis(
    req: WhatIfRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return roadmap_service.generate_what_if_analysis(db, current_user.id, req.alternate_goal_id)

# ----------------- COURSES, PROJECTS & SEMANTIC SEARCH ----------------- #

@app.get("/api/courses")
def get_courses(
    q: Optional[str] = Query(None),
    skill_id: Optional[str] = Query(None),
    difficulty: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if q:
        scored = embedding_service.semantic_search_courses(db, q, top_k=10)
        return [
            {
                **c.__dict__,
                "match_score": round(score * 100, 1)
            }
            for c, score in scored
        ]

    query = db.query(Course)
    if skill_id:
        query = query.filter(Course.skill_id == skill_id)
    if difficulty:
        query = query.filter(Course.difficulty == difficulty)
    
    courses = query.all()
    # Rank through recommendation service
    ranked = recommendation_service.rank_courses_for_user(db, current_user.id, courses, limit=30)
    return [
        {
            "id": r.resource.id,
            "title": r.resource.title,
            "skill_id": r.resource.skill_id,
            "description": r.resource.description,
            "difficulty": r.resource.difficulty,
            "duration_hours": r.resource.duration_hours,
            "learning_type": r.resource.learning_type,
            "source": r.resource.source,
            "url": r.resource.url,
            "rating": r.resource.rating,
            "rating_count": r.resource.rating_count,
            "recommendation_score": round(r.score * 100, 1),
            "reasons": r.reasons,
            "breakdown": r.breakdown,
            "unmet_prerequisites": r.unmet_prerequisites
        }
        for r in ranked
    ]

@app.get("/api/projects")
def get_projects(
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    if q:
        scored = embedding_service.semantic_search_projects(db, q, top_k=8)
        return [{**p.__dict__, "match_score": round(score * 100, 1)} for p, score in scored]
    return db.query(Project).all()

# ----------------- ASSESSMENTS ----------------- #

@app.get("/api/assessments")
def list_assessments(db: Session = Depends(get_db)):
    return db.query(Assessment).all()

@app.get("/api/assessments/{assessment_id}", response_model=AssessmentDetailResponse)
def get_assessment(assessment_id: str, db: Session = Depends(get_db)):
    return assessment_service.get_assessment(db, assessment_id)

@app.post("/api/assessments/{assessment_id}/submit", response_model=AssessmentSubmitResponse)
def submit_assessment(
    assessment_id: str,
    req: AssessmentSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return assessment_service.submit_assessment(db, current_user.id, assessment_id, req.answers)

# ----------------- AI LEARNING MENTOR CHAT ----------------- #

@app.get("/api/chat/history", response_model=ChatHistoryResponse)
def get_chat_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    messages = db.query(ChatMessage).filter(
        ChatMessage.user_id == current_user.id
    ).order_by(ChatMessage.timestamp.asc()).all()

    return ChatHistoryResponse(
        messages=[
            ChatMessageResponse(
                id=m.id,
                role=m.role,
                content=m.content,
                timestamp=m.timestamp
            )
            for m in messages
        ]
    )

@app.post("/api/chat", response_model=ChatMessageResponse)
def chat_with_mentor(
    req: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Save user message
    user_msg = ChatMessage(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        role="user",
        content=req.message
    )
    db.add(user_msg)
    db.flush()

    profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == current_user.id).first()
    goal = db.query(CareerGoal).filter(CareerGoal.id == profile.career_goal_id).first() if profile and profile.career_goal_id else None
    all_skills = {s.id: s for s in db.query(Skill).all()}
    user_prof = skill_service.get_user_proficiencies(db, current_user.id)
    roadmap_resp = roadmap_service.get_roadmap_response(db, current_user.id)

    next_action = None
    if roadmap_resp and roadmap_resp.next_best_action:
        nba = roadmap_resp.next_best_action
        next_action = {
            "title": nba.title,
            "skill_name": nba.skill_name,
            "action_type": nba.action_type,
            "estimated_minutes": nba.estimated_minutes,
        }

    completed, improving, missing, locked = [], [], [], []
    if goal:
        for r in (goal.required_skills or []):
            sid = r["skill_id"]
            min_prof = r.get("min_proficiency", 0.7)
            prof = user_prof.get(sid, 0.0)
            met, miss_ids = prerequisite_service.are_prerequisites_met(sid, user_prof)
            entry = {
                "skill_id": sid,
                "name": all_skills[sid].name if sid in all_skills else sid,
                "proficiency_pct": int(prof * 100),
                "required_pct": int(min_prof * 100),
                "prerequisites_met": met,
                "missing_prerequisites": [
                    {"id": m, "name": all_skills[m].name if m in all_skills else m, "proficiency_pct": int(user_prof.get(m, 0) * 100)}
                    for m in miss_ids
                ],
            }
            if prof >= min_prof:
                completed.append(entry)
            elif prof >= 0.35:
                improving.append(entry)
            else:
                missing.append(entry)
            if not met:
                locked.append(entry)

    if roadmap_resp:
        locked = []
        for item in roadmap_resp.items:
            if item.status == "LOCKED":
                _met, miss_ids = prerequisite_service.are_prerequisites_met(item.skill_id, user_prof)
                locked.append({
                    "skill_id": item.skill_id,
                    "name": item.skill_name,
                    "missing_prerequisites": [
                        {"id": m, "name": all_skills[m].name if m in all_skills else m, "proficiency_pct": int(user_prof.get(m, 0) * 100)}
                        for m in miss_ids
                    ],
                })

    results = db.query(AssessmentResult).filter(AssessmentResult.user_id == current_user.id).order_by(AssessmentResult.taken_at.desc()).limit(8).all()
    assessment_scores = [
        {
            "assessment_id": a.assessment_id,
            "skill_id": a.skill_id,
            "skill_name": all_skills[a.skill_id].name if a.skill_id in all_skills else a.skill_id,
            "score": a.score,
            "passed": a.passed,
        }
        for a in results
    ]

    ranked = recommendation_service.rank_courses_for_user(db, current_user.id, db.query(Course).all(), limit=5)
    ranked_courses = [
        {
            "id": s.resource.id,
            "title": s.resource.title,
            "skill_id": s.resource.skill_id,
            "url": s.resource.url,
            "source": s.resource.source,
            "difficulty": s.resource.difficulty,
            "duration_hours": s.resource.duration_hours,
            "learning_type": s.resource.learning_type,
            "reasons": s.reasons[:3],
        }
        for s in ranked[:5]
    ]

    rag_hits = embedding_service.semantic_search_courses(db, req.message, top_k=5)
    rag_courses = [
        {
            "id": c.id,
            "title": c.title,
            "skill_id": c.skill_id,
            "url": c.url,
            "source": c.source,
            "difficulty": c.difficulty,
            "duration_hours": c.duration_hours,
            "learning_type": c.learning_type,
        }
        for c, _score in rag_hits
    ]
    catalog_courses = ranked_courses or rag_courses

    rag_projects = embedding_service.semantic_search_projects(db, req.message, top_k=3)
    catalog_projects = [
        {
            "id": p.id,
            "title": p.title,
            "skill_id": p.skill_id,
            "difficulty": p.difficulty,
            "estimated_hours": p.estimated_hours,
            "description": (p.description or "")[:220],
            "deliverables": (p.deliverables or [])[:4],
        }
        for p, _score in rag_projects
    ]

    q = (req.message or "").lower()
    what_if_facts = None
    if "what if" in q or ("switch" in q and "career" in q):
        alt = None
        for g in db.query(CareerGoal).all():
            title_l = (g.title or "").lower()
            if g.id != (goal.id if goal else None) and any(tok in q for tok in title_l.split() if len(tok) > 3):
                alt = g
                break
        if alt:
            wi = roadmap_service.generate_what_if_analysis(db, current_user.id, alt.id)
            what_if_facts = {
                "current_goal_title": wi.current_goal_title,
                "current_readiness_score": wi.current_readiness_score,
                "alternate_goal_title": wi.alternate_goal_title,
                "alternate_readiness_score": wi.alternate_readiness_score,
                "transferable_skills": wi.transferable_skills,
                "new_skills_required": wi.new_skills_required,
            }

    facts = {
        "learner": {
            "name": current_user.full_name or "Learner",
            "career_goal": goal.title if goal else (profile.custom_goal if profile else None),
            "custom_goal": profile.custom_goal if profile else None,
            "previous_experience": profile.previous_experience if profile else None,
            "interests": profile.interests if profile else [],
            "learning_preference": profile.learning_preference if profile else None,
            "available_hours_per_day": profile.available_hours_per_day if profile else None,
            "readiness_score_pct": profile.readiness_score if profile else None,
            "estimated_days_to_complete": roadmap_resp.estimated_days_to_complete if roadmap_resp else None,
        },
        "completed_skills": completed,
        "improving_skills": improving,
        "missing_skills": missing,
        "assessment_scores": assessment_scores,
        "DETERMINISTIC_NEXT_ACTION": next_action,
        "DETERMINISTIC_PREREQUISITES": locked,
        "DETERMINISTIC_RECOMMENDATIONS": ranked_courses,
        "DETERMINISTIC_WHAT_IF": what_if_facts,
        "locked_skills": locked,
    }
    retrieved_catalog = {
        "courses": catalog_courses[:5],
        "projects": catalog_projects,
        "skills": [
            {"id": s.id, "name": s.name, "category": s.category, "description": s.description}
            for s in list(all_skills.values())
            if any(tok in ((s.name or "") + " " + (s.id or "")).lower() for tok in q.split() if len(tok) > 2)
        ][:6],
    }

    history_records = db.query(ChatMessage).filter(
        ChatMessage.user_id == current_user.id
    ).order_by(ChatMessage.timestamp.desc()).limit(8).all()
    history_records.reverse()
    chat_history = [{"role": h.role, "content": h.content} for h in history_records if h.id != user_msg.id]

    mentor_resp = ai_service.chat_mentor(
        user_message=req.message,
        facts=facts,
        retrieved_catalog=retrieved_catalog,
        chat_history=chat_history
    )

    ai_msg = ChatMessage(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        role="assistant",
        content=mentor_resp["content"]
    )
    db.add(ai_msg)
    db.commit()

    return ChatMessageResponse(
        id=ai_msg.id,
        role=ai_msg.role,
        content=ai_msg.content,
        timestamp=ai_msg.timestamp,
        suggested_actions=mentor_resp.get("suggested_actions")
    )

# ----------------- FEEDBACK LOOP ----------------- #

@app.post("/api/recommendations/feedback", response_model=FeedbackResponse)
def submit_feedback(
    req: RecommendationFeedbackCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    feedback = RecommendationFeedback(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        resource_id=req.resource_id,
        resource_type=req.resource_type,
        is_helpful=req.is_helpful,
        reason=req.reason,
        comment=req.comment
    )
    db.add(feedback)
    db.commit()
    return FeedbackResponse(
        id=feedback.id,
        status="success",
        message="Thank you! Your feedback has been recorded and will adapt future recommendations."
    )

# ----------------- DASHBOARD OVERVIEW ----------------- #

@app.get("/api/dashboard")
def get_dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(LearnerProfile).filter(LearnerProfile.user_id == current_user.id).first()
    goal = db.query(CareerGoal).filter(CareerGoal.id == profile.career_goal_id).first() if profile and profile.career_goal_id else None
    
    gaps = skill_service.analyze_skill_gaps(db, current_user.id, profile.career_goal_id) if profile and profile.career_goal_id else None
    roadmap = roadmap_service.get_roadmap_response(db, current_user.id)
    
    completed_assessments = db.query(AssessmentResult).filter(
        AssessmentResult.user_id == current_user.id,
        AssessmentResult.passed == True
    ).count()

    return {
        "user": {
            "id": current_user.id,
            "email": current_user.email,
            "full_name": current_user.full_name,
            "streak_days": current_user.streak_days
        },
        "goal": {
            "id": goal.id if goal else None,
            "title": goal.title if goal else "Custom Path",
            "category": goal.category if goal else "Engineering"
        },
        "readiness_score": profile.readiness_score if profile else 0.0,
        "completed_assessments": completed_assessments,
        "skill_gaps": gaps,
        "roadmap": roadmap
    }
