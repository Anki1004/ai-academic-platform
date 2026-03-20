from __future__ import annotations
from pydantic import BaseModel, EmailStr, Field
from typing import Any, Optional
from datetime import datetime


# ── Auth ──────────────────────────────────────────────────
class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str = Field(min_length=1)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    access_token: str
    user: dict[str, Any]


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    preferences: Optional[dict[str, Any]] = None


# ── Chat / AI ────────────────────────────────────────────
class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    tool: str = "general"
    session_id: Optional[str] = None
    context: Optional[dict[str, Any]] = None


class ChatResponse(BaseModel):
    reply: str
    model_used: str
    session_id: str
    tokens_used: int = 0


# ── PDF ──────────────────────────────────────────────────
class PDFChatRequest(BaseModel):
    question: str = Field(min_length=1)
    pdf_id: str


class PDFUploadResponse(BaseModel):
    pdf_id: str
    filename: str
    page_count: int
    text_preview: str


# ── Quiz ─────────────────────────────────────────────────
class QuizGenerateRequest(BaseModel):
    topic: str
    num_questions: int = Field(default=5, ge=3, le=15)
    difficulty: str = "medium"


class QuizQuestion(BaseModel):
    id: int
    question: str
    options: list[str]
    correct_index: int
    explanation: str


class QuizResponse(BaseModel):
    quiz_id: str
    topic: str
    difficulty: str
    questions: list[QuizQuestion]


class QuizSubmitRequest(BaseModel):
    quiz_id: str
    answers: list[int]  # index of selected option per question
    time_taken_s: int = 0


class QuizResultResponse(BaseModel):
    score: int
    total: int
    score_pct: float
    results: list[dict[str, Any]]


# ── Assignment ───────────────────────────────────────────
class AssignmentGenerateRequest(BaseModel):
    topic: str
    style: str = "Academic Essay"
    word_count: int = Field(default=1000, ge=300, le=5000)


class AssignmentCheckRequest(BaseModel):
    text: str = Field(min_length=50)


# ── Notes ────────────────────────────────────────────────
class NotesSummarizeRequest(BaseModel):
    text: str = Field(min_length=20)
    length: str = "medium"  # short | medium | detailed
    title: Optional[str] = None


# ── Study Planner ────────────────────────────────────────
class StudyPlanRequest(BaseModel):
    subjects: list[str]
    exam_date: str  # ISO date
    hours_per_day: float = 4.0
    include_ai_tips: bool = False


# ── Exam Paper ───────────────────────────────────────────
class ExamPaperRequest(BaseModel):
    subject: str
    difficulty: str = "Mixed"
    duration: str = "2 Hours"
    total_marks: int = 100


# ── Code ─────────────────────────────────────────────────
class CodeRunRequest(BaseModel):
    code: str
    language: str = "python"
    stdin: str = ""
    timeout: int = Field(default=10, ge=3, le=30)


class CodeRunResponse(BaseModel):
    stdout: str
    stderr: str
    exit_code: int = 0


class CodeHelpRequest(BaseModel):
    code: str
    action: str = "debug"  # debug | explain | optimize | write
    language: str = "python"
    error_message: Optional[str] = None
    description: Optional[str] = None  # for "write" action


# ── Dashboard ────────────────────────────────────────────
class DashboardStats(BaseModel):
    total_messages: int
    total_quizzes: int
    avg_quiz_score: float
    total_study_mins: int
    streak_count: int
    subjects_covered: int
    feature_usage: dict[str, int]
    recent_activity: list[dict[str, Any]]
    weak_subjects: list[str]
    strong_subjects: list[str]
    daily_activity: list[dict[str, Any]]


# ── Recommender ──────────────────────────────────────────
class RecommendationRequest(BaseModel):
    focus_topic: Optional[str] = None
