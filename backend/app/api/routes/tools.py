from __future__ import annotations
import uuid
from datetime import date, timedelta
from fastapi import APIRouter, Depends

from app.schemas.schemas import (
    AssignmentGenerateRequest, AssignmentCheckRequest,
    NotesSummarizeRequest, StudyPlanRequest, ExamPaperRequest,
    CodeRunRequest, CodeRunResponse, CodeHelpRequest,
    RecommendationRequest, DashboardStats,
)
from app.core.auth import get_current_user
from app.core.database import get_db
from app.services.ai_service import get_ai_response
from app.services.code_runner import run_code
from app.services.intelligence import get_dashboard_data, track_usage, update_streak
from app.prompts.templates import get_system_prompt, build_user_prompt

router = APIRouter(tags=["tools"])


# ── Assignment Generator ──────────────────────────────────────────────

@router.post("/assignments/generate")
async def generate_assignment(req: AssignmentGenerateRequest, user=Depends(get_current_user)):
    system = get_system_prompt("assignment_writer", user)
    prompt = build_user_prompt(req.topic, "assignment_writer", style=req.style, word_count=req.word_count)

    reply, model, tokens = await get_ai_response(prompt, system)

    db = get_db()
    db.table("assignments").insert({
        "user_id": user["id"],
        "title": req.topic[:200],
        "topic": req.topic,
        "style": req.style,
        "word_count": req.word_count,
        "content": reply,
    }).execute()

    track_usage(user["id"], "assignment_generate")
    return {"content": reply, "model_used": model}


@router.post("/assignments/check")
async def check_assignment(req: AssignmentCheckRequest, user=Depends(get_current_user)):
    system = get_system_prompt("assignment_checker", user)
    prompt = build_user_prompt(req.text, "assignment_checker")

    reply, model, tokens = await get_ai_response(prompt, system)

    words = req.text.split()
    import re
    sentences = [s.strip() for s in re.split(r'[.!?]+', req.text) if s.strip()]

    track_usage(user["id"], "assignment_check")
    return {
        "feedback": reply,
        "stats": {
            "word_count": len(words),
            "sentence_count": len(sentences),
            "avg_sentence_length": round(len(words) / max(1, len(sentences)), 1),
        },
        "model_used": model,
    }


@router.get("/assignments/history")
async def assignment_history(limit: int = 20, user=Depends(get_current_user)):
    db = get_db()
    result = (
        db.table("assignments")
        .select("id, title, style, word_count, created_at")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data or []


# ── Notes Summarizer ──────────────────────────────────────────────────

@router.post("/notes/summarize")
async def summarize_notes(req: NotesSummarizeRequest, user=Depends(get_current_user)):
    system = get_system_prompt("notes_summarizer", user)
    prompt = build_user_prompt(req.text, "notes_summarizer", length=req.length)

    reply, model, tokens = await get_ai_response(prompt, system)

    db = get_db()
    db.table("notes").insert({
        "user_id": user["id"],
        "title": req.title or "Untitled Summary",
        "original_text": req.text[:10000],
        "summary": reply,
    }).execute()

    track_usage(user["id"], "notes_summarize")
    return {"summary": reply, "model_used": model}


@router.get("/notes/history")
async def notes_history(limit: int = 20, user=Depends(get_current_user)):
    db = get_db()
    result = (
        db.table("notes")
        .select("id, title, summary, created_at")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data or []


# ── Study Planner ─────────────────────────────────────────────────────

@router.post("/planner/generate")
async def generate_plan(req: StudyPlanRequest, user=Depends(get_current_user)):
    exam = date.fromisoformat(req.exam_date)
    today = date.today()
    days_left = (exam - today).days

    if days_left <= 0:
        return {"error": "Exam date must be in the future"}
    if not req.subjects:
        return {"error": "Provide at least one subject"}

    # Build offline plan
    plan = []
    day = today
    idx = 0
    while day < exam:
        is_rev = (exam - day).days <= 3
        subject = "All Subjects — Revision" if is_rev else req.subjects[idx % len(req.subjects)]
        plan.append({
            "date": day.isoformat(),
            "date_display": day.strftime("%a, %d %b %Y"),
            "subject": subject,
            "hours": req.hours_per_day if not is_rev else min(req.hours_per_day + 1, 8),
            "is_revision": is_rev,
        })
        if not is_rev:
            idx += 1
        day += timedelta(days=1)

    result = {"plan": plan[:90], "days_left": days_left, "total_hours": round(days_left * req.hours_per_day)}

    # Optional AI tips
    if req.include_ai_tips:
        system = get_system_prompt("study_planner", user)
        prompt = (
            f"I have {days_left} days to prepare for: {', '.join(req.subjects)}. "
            f"I study {req.hours_per_day}h/day. "
            f"Give: 1) priority order, 2) one tip per subject, 3) revision strategy for last 3 days."
        )
        tips, model, _ = await get_ai_response(prompt, system)
        result["ai_tips"] = tips

    track_usage(user["id"], "study_planner")
    return result


# ── Exam Paper Generator ──────────────────────────────────────────────

@router.post("/exam/generate")
async def generate_exam(req: ExamPaperRequest, user=Depends(get_current_user)):
    system = get_system_prompt("exam_paper", user)
    prompt = build_user_prompt(
        req.subject, "exam_paper",
        total_marks=req.total_marks, duration=req.duration, difficulty=req.difficulty,
    )

    reply, model, tokens = await get_ai_response(prompt, system)
    track_usage(user["id"], "exam_generate")
    return {"paper": reply, "model_used": model}


# ── Code Runner ───────────────────────────────────────────────────────

@router.post("/code/run", response_model=CodeRunResponse)
async def run_user_code(req: CodeRunRequest, user=Depends(get_current_user)):
    result = run_code(req.code, req.language, req.stdin, req.timeout)
    track_usage(user["id"], "code_run")
    return CodeRunResponse(**result)


@router.post("/code/help")
async def code_help(req: CodeHelpRequest, user=Depends(get_current_user)):
    tool = "code_writer" if req.action == "write" else "code_helper"
    system = get_system_prompt(tool, user)
    prompt = build_user_prompt(
        req.code if req.action != "write" else (req.description or req.code),
        tool,
        action=req.action,
        language=req.language,
        error_message=req.error_message,
        description=req.description,
    )

    reply, model, tokens = await get_ai_response(prompt, system)
    track_usage(user["id"], f"code_{req.action}")
    return {"result": reply, "model_used": model}


# ── Study Recommender ─────────────────────────────────────────────────

@router.post("/recommender")
async def get_recommendations(req: RecommendationRequest, user=Depends(get_current_user)):
    # Get user's studied topics from quiz history
    db = get_db()
    quizzes = db.table("quiz_results").select("subject").eq("user_id", user["id"]).execute()
    topics = list(set(q["subject"] for q in (quizzes.data or [])))

    system = get_system_prompt("recommender", user)
    prompt = build_user_prompt(
        req.focus_topic or "General CS",
        "recommender",
        topics_studied=topics,
    )

    reply, model, tokens = await get_ai_response(prompt, system)
    track_usage(user["id"], "recommender")
    return {"recommendations": reply, "model_used": model, "topics_studied": topics}


# ── Dashboard ─────────────────────────────────────────────────────────

@router.get("/dashboard", response_model=DashboardStats)
async def dashboard(user=Depends(get_current_user)):
    data = get_dashboard_data(user["id"])
    return DashboardStats(**data)
