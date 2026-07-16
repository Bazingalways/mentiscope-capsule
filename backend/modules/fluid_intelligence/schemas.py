from pydantic import BaseModel

class StartRequest(BaseModel):
    session_id: str
    student_id: str | None = None

class AnswerRequest(BaseModel):
    session_id: str
    question_id: str
    answer: str
    duration_ms: int

class FinishRequest(BaseModel):
    session_id: str

