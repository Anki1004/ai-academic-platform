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
    except Exception as e:
        msg = str(e)
        if "already" in msg.lower() or "exists" in msg.lower():
            raise HTTPException(status_code=409, detail="An account with this email already exists")
        raise HTTPException(status_code=400, detail="Signup failed. Please try again.")

    if not result.user:
      print("FULL ERROR:", str(e))  # shows in Render logs
      raise HTTPException(status_code=400, detail=str(e))

    token = create_access_token(result.user.id, req.email)

    # Profile may not exist yet if the trigger hasn't fired; build a fallback
    db = get_db()
    profile = db.table("profiles").select("*").eq("id", result.user.id).execute()
    user_data = profile.data[0] if profile.data else {
        "id": result.user.id,
        "email": req.email,
        "full_name": req.full_name,
        "preferences": {"theme": "dark", "difficulty": "medium"},
        "streak_count": 0,
    }

    return AuthResponse(access_token=token, user=user_data)


@router.post("/login", response_model=AuthResponse)
async def login(req: LoginRequest):
    s = get_settings()
    from supabase import create_client
    client = create_client(s.supabase_url, s.supabase_key)

    try:
        result = client.auth.sign_in_with_password({
            "email": req.email,
            "password": req.password,
        })
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not result.user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token(result.user.id, req.email)
    db = get_db()
    profile = db.table("profiles").select("*").eq("id", result.user.id).execute()
    user_data = profile.data[0] if profile.data else {
        "id": result.user.id,
        "email": req.email,
        "full_name": "",
        "preferences": {"theme": "dark", "difficulty": "medium"},
        "streak_count": 0,
    }

    return AuthResponse(access_token=token, user=user_data)


@router.get("/me")
async def get_me(user=Depends(get_current_user)):
    return user


@router.patch("/profile")
async def update_profile(req: ProfileUpdate, user=Depends(get_current_user)):
    db = get_db()
    update_data = {}
    if req.full_name is not None:
        update_data["full_name"] = req.full_name
    if req.preferences is not None:
        update_data["preferences"] = req.preferences
    if not update_data:
        return user

    db.table("profiles").update(update_data).eq("id", user["id"]).execute()
    return {**user, **update_data}
