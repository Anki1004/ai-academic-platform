"""
Student Intelligence — Activity tracking, weakness detection, personalized recommendations.
"""
from __future__ import annotations
from datetime import datetime, timedelta, timezone
from app.core.database import get_db


def get_dashboard_data(user_id: str) -> dict:
    db = get_db()

    # Basic stats — wrapped in try/except for resilience
    try:
        profile = db.table("profiles").select("streak_count, last_active").eq("id", user_id).execute()
        streak = profile.data[0]["streak_count"] if profile.data else 0
    except Exception:
        streak = 0

    try:
        msgs = db.table("chat_history").select("id", count="exact").eq("user_id", user_id).execute()
        total_messages = msgs.count or 0
    except Exception:
        total_messages = 0

    try:
        quizzes = db.table("quiz_results").select("*").eq("user_id", user_id).execute()
        quiz_data = quizzes.data or []
        total_quizzes = len(quiz_data)
        avg_score = (sum(q.get("score_pct", 0) for q in quiz_data) / len(quiz_data)) if quiz_data else 0.0
    except Exception:
        quiz_data = []
        total_quizzes = 0
        avg_score = 0.0

    try:
        sessions = db.table("study_sessions").select("duration_mins").eq("user_id", user_id).execute()
        total_mins = sum(s.get("duration_mins", 0) for s in (sessions.data or []))
    except Exception:
        total_mins = 0

    unique_subjects = len(set(s.get("subject", "") for s in quiz_data)) if quiz_data else 0

    # Feature usage breakdown
    try:
        usage_raw = db.table("feature_usage").select("feature").eq("user_id", user_id).execute()
        feature_counts: dict[str, int] = {}
        for row in (usage_raw.data or []):
            f = row.get("feature", "unknown")
            feature_counts[f] = feature_counts.get(f, 0) + 1
    except Exception:
        feature_counts = {}

    # Recent activity
    try:
        recent = (
            db.table("chat_history")
            .select("role, content, tool, created_at")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(10)
            .execute()
        )
        recent_activity = [
            {"role": r["role"], "content": (r.get("content") or "")[:120], "tool": r.get("tool", ""), "time": r.get("created_at", "")}
            for r in (recent.data or [])
        ]
    except Exception:
        recent_activity = []

    # Weak/strong subjects from quiz scores
    weak, strong = _analyze_subjects(quiz_data)

    # Daily activity (last 14 days)
    daily = _daily_activity(user_id)

    return {
        "total_messages": total_messages,
        "total_quizzes": total_quizzes,
        "avg_quiz_score": round(avg_score, 1),
        "total_study_mins": total_mins,
        "streak_count": streak,
        "subjects_covered": unique_subjects,
        "feature_usage": feature_counts,
        "recent_activity": recent_activity,
        "weak_subjects": weak,
        "strong_subjects": strong,
        "daily_activity": daily,
    }


def _analyze_subjects(quiz_data: list[dict]) -> tuple[list[str], list[str]]:
    subject_scores: dict[str, list[float]] = {}
    for q in quiz_data:
        subj = q.get("subject", "unknown")
        subject_scores.setdefault(subj, []).append(q.get("score_pct", 0))

    weak = []
    strong = []
    for subj, scores in subject_scores.items():
        avg = sum(scores) / len(scores)
        if avg < 50:
            weak.append(subj)
        elif avg >= 75:
            strong.append(subj)

    return weak, strong


def _daily_activity(user_id: str) -> list[dict]:
    db = get_db()
    cutoff = (datetime.now(timezone.utc) - timedelta(days=14)).isoformat()

    msgs = (
        db.table("chat_history")
        .select("created_at")
        .eq("user_id", user_id)
        .gte("created_at", cutoff)
        .execute()
    )

    day_counts: dict[str, int] = {}
    for m in (msgs.data or []):
        day = m["created_at"][:10]
        day_counts[day] = day_counts.get(day, 0) + 1

    result = []
    for i in range(14):
        d = (datetime.now(timezone.utc) - timedelta(days=13 - i)).strftime("%Y-%m-%d")
        result.append({"date": d, "count": day_counts.get(d, 0)})

    return result


def update_streak(user_id: str) -> int:
    db = get_db()
    profile = db.table("profiles").select("streak_count, last_active").eq("id", user_id).execute()
    if not profile.data:
        return 0

    last_active = profile.data[0]["last_active"]
    streak = profile.data[0]["streak_count"]
    now = datetime.now(timezone.utc)

    if last_active:
        from dateutil import parser
        last = parser.parse(last_active) if isinstance(last_active, str) else last_active
        diff = (now.date() - last.date()).days
        if diff == 1:
            streak += 1
        elif diff > 1:
            streak = 1
        # Same day — no change
    else:
        streak = 1

    db.table("profiles").update({
        "streak_count": streak,
        "last_active": now.isoformat(),
        "updated_at": now.isoformat(),
    }).eq("id", user_id).execute()

    return streak


def track_usage(user_id: str, feature: str, metadata: dict | None = None) -> None:
    db = get_db()
    db.table("feature_usage").insert({
        "user_id": user_id,
        "feature": feature,
        "metadata": metadata or {},
    }).execute()
