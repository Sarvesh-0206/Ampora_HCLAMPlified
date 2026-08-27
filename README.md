# AI Personalized Learning Path

Phase 1 delivers a backend AI prototype that accepts a learner profile JSON and
returns a structured personalized learning roadmap.

## Repository Structure

```text
frontend/
  src/
    components/
    pages/
    services/
    hooks/
    App.jsx
backend/
  app/
    main.py
    routes/
    services/
    models/
    database/
  tests/
  requirements.txt
data/
database/
```

## Run Phase 1 (Backend AI Prototype)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Generate a roadmap:

```bash
curl -X POST http://127.0.0.1:8000/api/roadmap/generate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alex",
    "career_goal": "Machine Learning Engineer",
    "skills": {"Python": "Intermediate", "Statistics": "Beginner"},
    "experience_level": "Intermediate",
    "completed_courses": ["Python Basics"],
    "interests": ["Artificial Intelligence", "Machine Learning"],
    "learning_preference": ["Projects", "Videos"],
    "weekly_study_hours": 10
  }'
```

## Run Tests

```bash
cd backend
pytest -q
```