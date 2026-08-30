from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class ChatMessageRequest(BaseModel):
    message: str

class ChatMessageResponse(BaseModel):
    id: str
    role: str
    content: str
    timestamp: datetime
    suggested_actions: Optional[List[str]] = None

class ChatHistoryResponse(BaseModel):
    messages: List[ChatMessageResponse]
