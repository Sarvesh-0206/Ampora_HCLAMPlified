import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from database.session import Base

class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=True)
    hashed_password = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    streak_days = Column(Integer, default=1)
    last_active = Column(DateTime, default=datetime.datetime.utcnow)

    profile = relationship("LearnerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    skills = relationship("LearnerSkill", back_populates="user", cascade="all, delete-orphan")
    roadmaps = relationship("Roadmap", back_populates="user", cascade="all, delete-orphan")
    assessment_results = relationship("AssessmentResult", back_populates="user", cascade="all, delete-orphan")
    chat_messages = relationship("ChatMessage", back_populates="user", cascade="all, delete-orphan")
    feedbacks = relationship("RecommendationFeedback", back_populates="user", cascade="all, delete-orphan")

class LearnerProfile(Base):
    __tablename__ = "learner_profiles"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), unique=True, nullable=False)
    career_goal_id = Column(String(64), nullable=True)
    custom_goal = Column(Text, nullable=True)
    previous_experience = Column(Text, nullable=True)
    interests = Column(JSON, default=list)  # list of strings
    learning_preference = Column(String(64), default="Mixed")  # Video, Reading, Projects, Hands-on, Mixed
    available_hours_per_day = Column(Float, default=2.0)
    readiness_score = Column(Float, default=0.0)  # 0.0 to 100.0

    user = relationship("User", back_populates="profile")

class Skill(Base):
    __tablename__ = "skills"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    category = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)

class LearnerSkill(Base):
    __tablename__ = "learner_skills"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    skill_id = Column(String(64), nullable=False, index=True)
    proficiency = Column(Float, default=0.0)  # 0.0 to 1.0 (Beginner=0.25, Interm=0.5, Adv=0.75, Expert=1.0)
    verified_by_assessment = Column(Boolean, default=False)
    last_updated = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="skills")

class CareerGoal(Base):
    __tablename__ = "career_goals"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    category = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)
    required_skills = Column(JSON, default=list)  # list of {"skill_id": str, "min_proficiency": float, "weight": float}
    recommended_skills = Column(JSON, default=list)

class Course(Base):
    __tablename__ = "courses"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    skill_id = Column(String(64), nullable=False, index=True)
    description = Column(Text, nullable=True)
    difficulty = Column(String(64), default="Beginner")  # Beginner, Intermediate, Advanced
    duration_hours = Column(Float, default=20.0)
    prerequisites = Column(JSON, default=list)  # list of skill_ids
    learning_type = Column(String(128), default="Video + Coding")
    source = Column(String(128), nullable=False)
    url = Column(String(512), nullable=False)
    rating = Column(Float, default=4.8)
    rating_count = Column(Integer, default=1000)

class Project(Base):
    __tablename__ = "projects"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    skill_id = Column(String(64), nullable=False, index=True)
    difficulty = Column(String(64), default="Intermediate")
    estimated_hours = Column(Float, default=15.0)
    description = Column(Text, nullable=True)
    deliverables = Column(JSON, default=list)
    prerequisites = Column(JSON, default=list)

class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(64), primary_key=True, index=True)
    skill_id = Column(String(64), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    passing_score = Column(Float, default=70.0)
    questions = Column(JSON, default=list)

class AssessmentResult(Base):
    __tablename__ = "assessment_results"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    assessment_id = Column(String(64), nullable=False)
    skill_id = Column(String(64), nullable=False)
    score = Column(Float, nullable=False)
    passed = Column(Boolean, nullable=False)
    answers = Column(JSON, default=dict)
    taken_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="assessment_results")

class Roadmap(Base):
    __tablename__ = "roadmaps"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    career_goal_id = Column(String(64), nullable=False)
    total_estimated_hours = Column(Float, default=100.0)
    pace_hours_per_day = Column(Float, default=2.0)
    status = Column(String(64), default="ACTIVE")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="roadmaps")
    items = relationship("RoadmapItem", back_populates="roadmap", cascade="all, delete-orphan", order_by="RoadmapItem.order_index")

class RoadmapItem(Base):
    __tablename__ = "roadmap_items"

    id = Column(String(64), primary_key=True, index=True)
    roadmap_id = Column(String(64), ForeignKey("roadmaps.id"), nullable=False, index=True)
    skill_id = Column(String(64), nullable=False)
    course_id = Column(String(64), nullable=True)
    project_id = Column(String(64), nullable=True)
    assessment_id = Column(String(64), nullable=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    order_index = Column(Integer, default=0)
    status = Column(String(64), default="LOCKED")  # COMPLETED, CURRENT, UNLOCKED, LOCKED
    reason = Column(Text, nullable=True)  # AI explainability reason
    estimated_hours = Column(Float, default=15.0)

    roadmap = relationship("Roadmap", back_populates="items")

class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    role = Column(String(32), nullable=False)  # user, assistant
    content = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="chat_messages")

class RecommendationFeedback(Base):
    __tablename__ = "recommendation_feedbacks"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    resource_id = Column(String(64), nullable=False)
    resource_type = Column(String(32), default="course")  # course, project
    is_helpful = Column(Boolean, nullable=False)
    reason = Column(String(255), nullable=True)
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="feedbacks")
