from fastapi import FastAPI

from app.routes import auth, chat, courses, profile, progress, roadmap

app = FastAPI(
    title="AI Personalized Learning Path API",
    version="0.1.0",
    description="Phase 1 backend prototype for personalized learning roadmaps.",
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(profile.router, prefix="/api/profile", tags=["profile"])
app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
app.include_router(roadmap.router, prefix="/api/roadmap", tags=["roadmap"])
app.include_router(courses.router, prefix="/api/courses", tags=["courses"])
app.include_router(progress.router, prefix="/api/progress", tags=["progress"])


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
