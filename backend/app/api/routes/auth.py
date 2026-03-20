from __future__ import annotations
from fastapi import APIRouter, HTTPException, Depends
from app.schemas.schemas import SignupRequest, LoginRequest, AuthResponse, ProfileUpdate
from app.core.config import get_settings
from app.core.auth import create_access_token, get_current_user
from app.core.database import get_db

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/signup", response_model=AuthResponse)
async def signup(req: SignupRequest):
    s = get_settings()
    from supabase import create_client
    client = create_client(s.supabase_url, s.supabase_key)

    try:
        result = client.auth.sign_up({
            "email": req.email,
            "password": req.password,
            "options": {"data": {"full_name": req.full_name}},
        })

        # 🔥 ensure signup worked
        if not result or not result.user:
            raise Exception("Signup failed: No user returned from Supabase")

    except Exception as e:
        msg = str(e)
        print("🔥 SUPABASE ERROR:", msg)

        if "already" in msg.lower() or "exists" in msg.lower():
            raise HTTPException(
                status_code=409,
                detail="User already exists"
            )

        raise HTTPException(
            status_code=400,
            detail=f"REAL ERROR: {msg}"
        )

    # ✅ generate token
    token = create_access_token(result.user.id, req.email)

    # ✅ fetch profile safely
    db = get_db()
    try:
        profile = db.table("profiles").select("*").eq("id", result.user.id).execute()
        user_data = profile.data[0] if profile.data else None
    except Exception as e:
        print("🔥 PROFILE FETCH ERROR:", str(e))
        user_data = None

    # ✅ fallback if profile missing
    if not user_data:
        user_data = {
            "id": result.user.id,
            "email": req.email,
            "full_name": req.full_name,
            "preferences": {"theme": "dark", "difficulty": "medium"},
            "streak_count": 0,
        }

    return AuthResponse(access_token=token, user=user_data)
