from __future__ import annotations
import json
import uuid
import re
from fastapi import APIRouter, Depends, HTTPException

from app.schemas.schemas import (
    QuizGenerateRequest, QuizResponse, QuizQuestion,
    QuizSubmitRequest, QuizResultResponse,
)
from app.core.auth import get_current_user
from app.core.database import get_db
from app.services.ai_service import get_ai_response
from app.services.intelligence import track_usage
from app.prompts.templates import get_system_prompt, build_user_prompt

router = APIRouter(prefix="/quiz", tags=["quiz"])

# In-memory quiz storage (for active quizzes before submission)
_active_quizzes: dict[str, dict] = {}


@router.post("/generate", response_model=QuizResponse)
async def generate_quiz(req: QuizGenerateRequest, user=Depends(get_current_user)):
    system = get_system_prompt("quiz_generator", user)
    user_prompt = build_user_prompt(
        req.topic, "quiz_generator",
        num_questions=req.num_questions,
        difficulty=req.difficulty,
    )

    reply, model, tokens = await get_ai_response(user_prompt, system)

    # Parse JSON from AI response
    questions = _parse_quiz_json(reply, req.num_questions)
    if not questions:
        raise HTTPException(500, "Failed to generate quiz. Please try again.")

    quiz_id = str(uuid.uuid4())
    _active_quizzes[quiz_id] = {
        "topic": req.topic,
        "difficulty": req.difficulty,
        "questions": [q.model_dump() for q in questions],
        "user_id": user["id"],
    }

    track_usage(user["id"], "quiz_generate")

    return QuizResponse(
        quiz_id=quiz_id,
        topic=req.topic,
        difficulty=req.difficulty,
        questions=questions,
    )


@router.post("/submit", response_model=QuizResultResponse)
async def submit_quiz(req: QuizSubmitRequest, user=Depends(get_current_user)):
    quiz = _active_quizzes.get(req.quiz_id)
    if not quiz:
        raise HTTPException(404, "Quiz not found or expired")
    if quiz["user_id"] != user["id"]:
        raise HTTPException(403, "Not your quiz")

    questions = quiz["questions"]
    if len(req.answers) != len(questions):
        raise HTTPException(400, f"Expected {len(questions)} answers, got {len(req.answers)}")

    correct = 0
    results = []
    for i, (q, ans) in enumerate(zip(questions, req.answers)):
        is_correct = ans == q["correct_index"]
        if is_correct:
            correct += 1
        results.append({
            "question": q["question"],
            "your_answer": ans,
            "correct_answer": q["correct_index"],
            "correct_option": q["options"][q["correct_index"]],
            "is_correct": is_correct,
            "explanation": q["explanation"],
        })

    score_pct = round((correct / len(questions)) * 100, 1)

    # Save to DB
    db = get_db()
    db.table("quiz_results").insert({
        "user_id": user["id"],
        "subject": quiz["topic"],
        "difficulty": quiz["difficulty"],
        "total_questions": len(questions),
        "correct": correct,
        "score_pct": score_pct,
        "questions": questions,
        "time_taken_s": req.time_taken_s,
    }).execute()

    # Cleanup
    _active_quizzes.pop(req.quiz_id, None)
    track_usage(user["id"], "quiz_submit")

    return QuizResultResponse(
        score=correct,
        total=len(questions),
        score_pct=score_pct,
        results=results,
    )


@router.get("/history")
async def quiz_history(limit: int = 20, user=Depends(get_current_user)):
    db = get_db()
    result = (
        db.table("quiz_results")
        .select("id, subject, difficulty, total_questions, correct, score_pct, time_taken_s, created_at")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data or []


@router.get("/performance")
async def quiz_performance(user=Depends(get_current_user)):
    """Subject-wise performance analysis."""
    db = get_db()
    result = db.table("quiz_results").select("subject, score_pct, difficulty, created_at").eq("user_id", user["id"]).execute()

    subjects: dict[str, list] = {}
    for row in (result.data or []):
        subj = row["subject"]
        subjects.setdefault(subj, []).append(row["score_pct"])

    analysis = []
    for subj, scores in subjects.items():
        avg = sum(scores) / len(scores)
        analysis.append({
            "subject": subj,
            "avg_score": round(avg, 1),
            "attempts": len(scores),
            "trend": "improving" if len(scores) > 1 and scores[-1] > scores[0] else "stable",
            "level": "strong" if avg >= 75 else "weak" if avg < 50 else "moderate",
        })

    return sorted(analysis, key=lambda x: x["avg_score"])


def _parse_quiz_json(text: str, expected: int) -> list[QuizQuestion] | None:
    """Try to extract quiz JSON from AI response."""
    # Try direct JSON parse
    for attempt in [text, _extract_json_block(text)]:
        try:
            data = json.loads(attempt)
            qs = data if isinstance(data, list) else data.get("questions", [])
            if qs:
                return [
                    QuizQuestion(
                        id=i + 1,
                        question=q["question"],
                        options=q["options"][:4],
                        correct_index=int(q.get("correct_index", 0)),
                        explanation=q.get("explanation", ""),
                    )
                    for i, q in enumerate(qs[:expected])
                ]
        except (json.JSONDecodeError, KeyError, TypeError, ValueError):
            continue
    return None


def _extract_json_block(text: str) -> str:
    # Find JSON between ```json ... ``` or { ... }
    m = re.search(r'```(?:json)?\s*(\{[\s\S]*?\})\s*```', text)
    if m:
        return m.group(1)
    m = re.search(r'(\{[\s\S]*"questions"[\s\S]*\})', text)
    if m:
        return m.group(1)
    m = re.search(r'(\[[\s\S]*\])', text)
    if m:
        return m.group(1)
    return text
