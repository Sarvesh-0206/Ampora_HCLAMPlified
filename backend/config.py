import os
from pydantic_settings import BaseSettings
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI-Powered Personalized Learning Path Recommender"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "hackathon-super-secret-jwt-key-2026-xyz-secure")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR}/learning_recommender.db")
    
    # Google Gemini API
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    # Demo User Constants
    DEMO_USER_ID: str = "demo-alex-ml-001"
    DEMO_USER_EMAIL: str = "alex.judge@hackathon.ai"
    DEMO_USER_NAME: str = "Alex Morgan"

    class Config:
        case_sensitive = True
        env_file = ".env"

settings = Settings()
