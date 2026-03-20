from __future__ import annotations
import uuid
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException

from app.schemas.schemas import (
    ChatRequest, ChatResponse, PDFChatRequest, PDFUploadResponse,
)
from app.core.auth import get_current_user
from app.core.database import get_db
from app.services.ai_service import get_ai_response, detect_intent
from app.services.rag_service import (
    extract_pdf_text, build_vector_store, get_pdf_context, cleanup_store,
)
from app.services.intelligence import track_usage, update_streak
from app.prompts.templates import get_system_prompt, build_user_prompt

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/", response_model=ChatResponse)
async def chat(req: ChatRequest, user=Depends(get_current_user)):
    db = get_db()
    user_id = user["id"]
    session_id = req.session_id or str(uuid.uuid4())

    # Auto-detect intent if tool is generic
    tool = req.tool
    if tool == "general":
        detected = detect_intent(req.message)
        if detected != "general":
            tool = detected

    # Get conversation history for context
    history_rows = (
        db.table("chat_history")
        .select("role, content")
        .eq("user_id", user_id)
        .eq("session_id", session_id)
        .order("created_at", desc=True)
        .limit(10)
        .execute()
    )
    history = list(reversed(history_rows.data)) if history_rows.data else []

    # Build prompts
    system = get_system_prompt(tool, user)
    user_prompt = build_user_prompt(req.message, tool, **(req.context or {}))

    # Call AI
    reply, model_used, tokens = await get_ai_response(user_prompt, system, history)

    # Save to DB
    now_entries = [
        {"user_id": user_id, "session_id": session_id, "role": "user",
         "content": req.message, "tool": tool, "model_used": model_used},
        {"user_id": user_id, "session_id": session_id, "role": "assistant",
         "content": reply, "tool": tool, "model_used": model_used, "tokens_used": tokens},
    ]
    db.table("chat_history").insert(now_entries).execute()

    # Track
    track_usage(user_id, tool)
    update_streak(user_id)

    return ChatResponse(reply=reply, model_used=model_used, session_id=session_id, tokens_used=tokens)


# ── PDF Upload & Chat ────────────────────────────────────────────────────

@router.post("/pdf/upload", response_model=PDFUploadResponse)
async def upload_pdf(file: UploadFile = File(...), user=Depends(get_current_user)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are accepted")

    contents = await file.read()
    if len(contents) > 20 * 1024 * 1024:
        raise HTTPException(400, "PDF too large (max 20MB)")

    pages, error = extract_pdf_text(contents)
    if error:
        raise HTTPException(400, error)

    pdf_id = str(uuid.uuid4())
    db = get_db()

    # Save metadata
    full_text = "\n\n".join(p["text"] for p in pages)
    db.table("pdf_documents").insert({
        "id": pdf_id,
        "user_id": user["id"],
        "filename": file.filename,
        "page_count": len(pages),
        "text_content": full_text[:50000],
    }).execute()

    # Build vector store
    build_vector_store(pdf_id, pages)

    track_usage(user["id"], "pdf_upload")

    return PDFUploadResponse(
        pdf_id=pdf_id,
        filename=file.filename,
        page_count=len(pages),
        text_preview=full_text[:500],
    )


@router.post("/pdf/ask", response_model=ChatResponse)
async def pdf_chat(req: PDFChatRequest, user=Depends(get_current_user)):
    user_id = user["id"]

    # Get PDF context via RAG
    context = get_pdf_context(req.pdf_id, req.question)
    if not context:
        # Try loading from DB if not in memory
        db = get_db()
        pdf_row = db.table("pdf_documents").select("*").eq("id", req.pdf_id).eq("user_id", user_id).execute()
        if not pdf_row.data:
            raise HTTPException(404, "PDF not found")
        # Rebuild from stored text
        text = pdf_row.data[0].get("text_content", "")
        if text:
            pages = [{"page": i + 1, "text": chunk} for i, chunk in enumerate(text.split("\n\n")) if chunk.strip()]
            build_vector_store(req.pdf_id, pages)
            context = get_pdf_context(req.pdf_id, req.question)

    system = get_system_prompt("pdf_chat", user)
    user_prompt = build_user_prompt(req.question, "pdf_chat", pdf_context=context)

    reply, model_used, tokens = await get_ai_response(user_prompt, system)

    # Save chat
    session_id = f"pdf-{req.pdf_id}"
    db = get_db()
    db.table("chat_history").insert([
        {"user_id": user_id, "session_id": session_id, "role": "user",
         "content": req.question, "tool": "pdf_chat", "model_used": model_used},
        {"user_id": user_id, "session_id": session_id, "role": "assistant",
         "content": reply, "tool": "pdf_chat", "model_used": model_used, "tokens_used": tokens},
    ]).execute()

    track_usage(user_id, "pdf_chat")

    return ChatResponse(reply=reply, model_used=model_used, session_id=session_id, tokens_used=tokens)


@router.get("/pdf/list")
async def list_pdfs(user=Depends(get_current_user)):
    db = get_db()
    result = (
        db.table("pdf_documents")
        .select("id, filename, page_count, created_at")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .limit(20)
        .execute()
    )
    return result.data or []


@router.delete("/pdf/{pdf_id}")
async def delete_pdf(pdf_id: str, user=Depends(get_current_user)):
    db = get_db()
    db.table("pdf_documents").delete().eq("id", pdf_id).eq("user_id", user["id"]).execute()
    cleanup_store(pdf_id)
    return {"ok": True}


@router.get("/history")
async def get_history(tool: str = "general", limit: int = 50, user=Depends(get_current_user)):
    db = get_db()
    query = db.table("chat_history").select("*").eq("user_id", user["id"])
    if tool != "all":
        query = query.eq("tool", tool)
    result = query.order("created_at", desc=True).limit(limit).execute()
    return result.data or []


@router.get("/sessions")
async def get_sessions(user=Depends(get_current_user)):
    db = get_db()
    result = (
        db.table("chat_history")
        .select("session_id, tool, created_at")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .limit(100)
        .execute()
    )
    # Group by session
    sessions: dict[str, dict] = {}
    for row in (result.data or []):
        sid = row["session_id"]
        if sid not in sessions:
            sessions[sid] = {"session_id": sid, "tool": row["tool"], "last_message": row["created_at"], "count": 0}
        sessions[sid]["count"] += 1
    return list(sessions.values())[:20]
