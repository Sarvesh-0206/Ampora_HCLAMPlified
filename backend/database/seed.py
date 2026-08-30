import json
import uuid
import os
from pathlib import Path
from database.session import engine, Base, SessionLocal
from database.models import User, LearnerProfile, Skill, LearnerSkill, CareerGoal, Course, Project, Assessment, Roadmap, RoadmapItem, ChatMessage

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

def init_and_seed_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Check if skills are already seeded
        existing_skills_count = db.query(Skill).count()
        if existing_skills_count == 0:
            print("🌱 Seeding Skills...")
            with open(DATA_DIR / "skills.json", "r", encoding="utf-8") as f:
                skills_data = json.load(f)
                for item in skills_data:
                    db.add(Skill(
                        id=item["id"],
                        name=item["name"],
                        category=item["category"],
                        description=item.get("description", "")
                    ))
            db.commit()

        # Seed Career Goals
        if db.query(CareerGoal).count() == 0:
            print("🌱 Seeding Career Goals...")
            with open(DATA_DIR / "career_goals.json", "r", encoding="utf-8") as f:
                goals_data = json.load(f)
                for item in goals_data:
                    db.add(CareerGoal(
                        id=item["id"],
                        title=item["title"],
                        category=item["category"],
                        description=item.get("description", ""),
                        required_skills=item.get("required_skills", []),
                        recommended_skills=item.get("recommended_skills", [])
                    ))
            db.commit()

        # Seed Courses
        if db.query(Course).count() == 0:
            print("🌱 Seeding Courses...")
            with open(DATA_DIR / "courses.json", "r", encoding="utf-8") as f:
                courses_data = json.load(f)
                for item in courses_data:
                    db.add(Course(
                        id=item["id"],
                        title=item["title"],
                        skill_id=item["skill_id"],
                        description=item.get("description", ""),
                        difficulty=item.get("difficulty", "Beginner"),
                        duration_hours=item.get("duration_hours", 20.0),
                        prerequisites=item.get("prerequisites", []),
                        learning_type=item.get("learning_type", "Video + Coding"),
                        source=item["source"],
                        url=item["url"],
                        rating=item.get("rating", 4.8),
                        rating_count=item.get("rating_count", 1000)
                    ))
            db.commit()

        # Seed Projects
        if db.query(Project).count() == 0:
            print("🌱 Seeding Projects...")
            with open(DATA_DIR / "projects.json", "r", encoding="utf-8") as f:
                projects_data = json.load(f)
                for item in projects_data:
                    db.add(Project(
                        id=item["id"],
                        title=item["title"],
                        skill_id=item["skill_id"],
                        difficulty=item.get("difficulty", "Intermediate"),
                        estimated_hours=item.get("estimated_hours", 15.0),
                        description=item.get("description", ""),
                        deliverables=item.get("deliverables", []),
                        prerequisites=item.get("prerequisites", [])
                    ))
            db.commit()

        # Seed Assessments
        if db.query(Assessment).count() == 0:
            print("🌱 Seeding Assessments...")
            with open(DATA_DIR / "assessments.json", "r", encoding="utf-8") as f:
                assessments_data = json.load(f)
                for item in assessments_data:
                    db.add(Assessment(
                        id=item["id"],
                        skill_id=item["skill_id"],
                        title=item["title"],
                        description=item.get("description", ""),
                        passing_score=item.get("passing_score", 70.0),
                        questions=item.get("questions", [])
                    ))
            db.commit()

        # Pre-seed Demo Judge User Alex Morgan
        demo_user = db.query(User).filter(User.id == "demo-alex-ml-001").first()
        if not demo_user:
            print("🌱 Seeding Demo Judge Profile (Alex Morgan)...")
            user = User(
                id="demo-alex-ml-001",
                email="alex.judge@hackathon.ai",
                full_name="Alex Morgan",
                streak_days=7
            )
            db.add(user)
            db.flush()

            profile = LearnerProfile(
                id=str(uuid.uuid4()),
                user_id=user.id,
                career_goal_id="ml_engineer",
                custom_goal="Become a Production Machine Learning Engineer with strong MLOps foundation.",
                previous_experience="CS undergraduate with 1 year Python and data scripting experience.",
                interests=["AI", "Deep Learning", "Mathematics", "Cloud"],
                learning_preference="Mixed",
                available_hours_per_day=2.0,
                readiness_score=72.0
            )
            db.add(profile)

            # Preloaded skills
            demo_skills = [
                ("python", 0.85, True),
                ("numpy_pandas", 0.75, True),
                ("statistics", 0.30, False),
                ("linear_algebra", 0.50, False),
                ("sql", 0.40, False),
                ("machine_learning", 0.15, False),
                ("scikit_learn", 0.10, False),
                ("deep_learning", 0.05, False)
            ]
            for skill_id, prof, verified in demo_skills:
                db.add(LearnerSkill(
                    id=str(uuid.uuid4()),
                    user_id=user.id,
                    skill_id=skill_id,
                    proficiency=prof,
                    verified_by_assessment=verified
                ))

            # Initial Demo Roadmap
            roadmap = Roadmap(
                id="roadmap-demo-alex-001",
                user_id=user.id,
                career_goal_id="ml_engineer",
                total_estimated_hours=135.0,
                pace_hours_per_day=2.0,
                status="ACTIVE"
            )
            db.add(roadmap)
            db.flush()

            roadmap_items = [
                {
                    "skill_id": "python",
                    "course_id": "c-py-02",
                    "project_id": "p-py-01",
                    "assessment_id": "quiz-python",
                    "title": "Python Core & Advanced Architecture",
                    "description": "Solidify object-oriented programming, data structures, and pytest test-driven code.",
                    "order_index": 0,
                    "status": "COMPLETED",
                    "reason": "Foundational programming requirement satisfied with 85% proficiency.",
                    "estimated_hours": 20.0
                },
                {
                    "skill_id": "numpy_pandas",
                    "course_id": "c-np-01",
                    "project_id": "p-np-01",
                    "assessment_id": "quiz-numpy_pandas",
                    "title": "NumPy & Pandas Data Wrangling",
                    "description": "Perform high-speed vectorized data manipulations, slicing, and tabular cleanups.",
                    "order_index": 1,
                    "status": "COMPLETED",
                    "reason": "Data manipulation prerequisite satisfied with 75% proficiency.",
                    "estimated_hours": 18.0
                },
                {
                    "skill_id": "statistics",
                    "course_id": "c-stat-01",
                    "project_id": "p-stat-01",
                    "assessment_id": "quiz-statistics",
                    "title": "Statistics & Probability for Data Science",
                    "description": "Master hypothesis testing, p-values, probability distributions, and Bayes Theorem.",
                    "order_index": 2,
                    "status": "CURRENT",
                    "reason": "Critical skill gap (30% vs required 70%). Required prerequisite to unlock Machine Learning.",
                    "estimated_hours": 25.0
                },
                {
                    "skill_id": "machine_learning",
                    "course_id": "c-ml-01",
                    "project_id": "p-ml-01",
                    "assessment_id": "quiz-machine_learning",
                    "title": "Machine Learning Fundamentals & Scikit-Learn",
                    "description": "Supervised learning, classification, regression, bias-variance tradeoff, and validation pipelines.",
                    "order_index": 3,
                    "status": "LOCKED",
                    "reason": "Locked until Statistics & Probability milestone reaches >= 70% passing score.",
                    "estimated_hours": 35.0
                },
                {
                    "skill_id": "deep_learning",
                    "course_id": "c-dl-01",
                    "project_id": "p-dl-01",
                    "assessment_id": None,
                    "title": "Deep Learning & Neural Architectures",
                    "description": "Perceptrons, backpropagation, CNNs, regularization, and PyTorch model architectures.",
                    "order_index": 4,
                    "status": "LOCKED",
                    "reason": "Locked until Machine Learning Fundamentals is completed.",
                    "estimated_hours": 40.0
                }
            ]

            for item in roadmap_items:
                db.add(RoadmapItem(
                    id=str(uuid.uuid4()),
                    roadmap_id=roadmap.id,
                    skill_id=item["skill_id"],
                    course_id=item["course_id"],
                    project_id=item["project_id"],
                    assessment_id=item["assessment_id"],
                    title=item["title"],
                    description=item["description"],
                    order_index=item["order_index"],
                    status=item["status"],
                    reason=item["reason"],
                    estimated_hours=item["estimated_hours"]
                ))

            # Initial AI chat history for demo
            db.add(ChatMessage(
                id=str(uuid.uuid4()),
                user_id=user.id,
                role="assistant",
                content="Hi Alex! I'm your AI Learning Mentor. I've analyzed your goal to become a Machine Learning Engineer. You have strong Python and Pandas foundations, but Statistics is your current bottleneck (30%). I recommend completing the Statistics assessment or course first to unlock Machine Learning Fundamentals. How can I help you today?"
            ))

            db.commit()
            print("✅ Pre-seeded Demo Judge Profile Successfully!")

        print("✨ Database Initialization & Seeding Complete.")
    except Exception as e:
        db.rollback()
        print(f"❌ Error during seeding: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    init_and_seed_db()
