from pydantic import BaseModel, EmailStr
from typing import Optional

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None
    firebase_token: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: Optional[str] = None
    firebase_token: Optional[str] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str
    full_name: Optional[str]
    has_profile: bool
