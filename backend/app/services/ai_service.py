"""
AI Service — Multi-model routing with fallback cascade.
Order: OpenRouter → Gemini (key rotation) → Claude → Error
"""
from __future__ import annotations
import json
import logging
from typing import Any

import httpx
from cachetools import TTLCache

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# Cache recent identical prompts for 5 minutes
_cache = TTLCache(maxsize=200, ttl=300)
_gemini_key_idx = 0

OPENROUTER_MODELS = [
    "google/gemini-2.0-flash-exp:free",
    "meta-llama/llama-3.3-70b-instruct:free",
]


async def get_ai_response(
    prompt: str,
    system_prompt: str,
    history: list[dict[str, str]] | None = None,
) -> tuple[str, str, int]:
    """
    Main entry point. Returns (response_text, model_source, approx_tokens).
    """
    # Build context from history
    context_block = ""
    if history:
        lines = []
        for msg in history[-8:]:
            role = "Student" if msg.get("role") == "user" else "AI"
            lines.append(f"{role}: {msg['content'][:300]}")
        context_block = "Previous conversation:\n" + "\n".join(lines) + "\n\n"

    full_prompt = context_block + prompt

    # Check cache
    cache_key = hash((full_prompt[:500], system_prompt[:200]))
    if cache_key in _cache:
        cached = _cache[cache_key]
        return cached[0], cached[1] + " (cached)", cached[2]

    # Cascade
    for provider_fn in [_call_openrouter, _call_gemini, _call_claude]:
        try:
            text, source, tokens = await provider_fn(full_prompt, system_prompt)
            if text:
                _cache[cache_key] = (text, source, tokens)
                return text, source, tokens
        except Exception as e:
            logger.warning(f"{provider_fn.__name__} failed: {e}")

    return (
        "⚠️ AI service is temporarily unavailable. Please try again in a moment.",
        "error",
        0,
    )


async def _call_openrouter(prompt: str, system_prompt: str) -> tuple[str | None, str, int]:
    s = get_settings()
    if not s.openrouter_api_key:
        return None, "", 0

    async with httpx.AsyncClient(timeout=45) as client:
        for model in OPENROUTER_MODELS:
            try:
                resp = await client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {s.openrouter_api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": prompt},
                        ],
                        "max_tokens": 4096,
                        "temperature": 0.7,
                    },
                )
                if resp.status_code != 200:
                    logger.warning(f"OpenRouter {model}: HTTP {resp.status_code}")
                    continue

                data = resp.json()
                choices = data.get("choices", [])
                if not choices:
                    continue

                text = (choices[0].get("message", {}).get("content") or "").strip()
                tokens = data.get("usage", {}).get("total_tokens", 0)
                if text:
                    return text, f"openrouter/{model.split('/')[0]}", tokens
            except Exception as e:
                logger.warning(f"OpenRouter {model} error: {e}")

    return None, "", 0


async def _call_gemini(prompt: str, system_prompt: str) -> tuple[str | None, str, int]:
    global _gemini_key_idx
    s = get_settings()
    keys = s.gemini_keys_list
    if not keys:
        return None, "", 0

    import asyncio
    import google.generativeai as genai

    num = len(keys)
    start = _gemini_key_idx % num
    full = f"{system_prompt}\n\n{prompt}"

    for i in range(num):
        idx = (start + i) % num
        try:
            genai.configure(api_key=keys[idx])
            model = genai.GenerativeModel(
                "gemini-1.5-flash",
                generation_config={"temperature": 0.7, "max_output_tokens": 4096},
            )
            response = await asyncio.to_thread(model.generate_content, full)
            text = (response.text or "").strip()
            if text:
                _gemini_key_idx = (idx + 1) % num
                return text, "gemini-1.5-flash", len(full.split()) + len(text.split())
        except Exception as e:
            logger.warning(f"Gemini key[{idx}] error: {e}")

    return None, "", 0


async def _call_claude(prompt: str, system_prompt: str) -> tuple[str | None, str, int]:
    s = get_settings()
    if not s.anthropic_api_key:
        return None, "", 0

    from anthropic import AsyncAnthropic

    try:
        client = AsyncAnthropic(api_key=s.anthropic_api_key, timeout=45.0)
        response = await client.messages.create(
            model="claude-3-haiku-20240307",
            system=system_prompt,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=4096,
        )
        text = "\n".join(b.text for b in response.content if b.type == "text").strip()
        tokens = (response.usage.input_tokens or 0) + (response.usage.output_tokens or 0)
        if text:
            return text, "claude-3-haiku", tokens
    except Exception as e:
        logger.warning(f"Claude error: {e}")

    return None, "", 0


def detect_intent(message: str) -> str:
    """Auto-detect the most appropriate tool from user message."""
    lower = message.lower()
    patterns = {
        "quiz_generator": ["quiz", "mcq", "test me", "test my knowledge"],
        "code_helper": ["debug", "fix this code", "what's wrong with", "optimize", "explain this code"],
        "code_writer": ["write code", "write a function", "create a program", "code for"],
        "assignment_writer": ["write an assignment", "write essay", "assignment on"],
        "notes_summarizer": ["summarize", "summarise", "summary of", "condense these notes"],
        "exam_paper": ["exam paper", "question paper", "generate paper"],
        "study_planner": ["study plan", "schedule", "timetable"],
        "pdf_chat": ["in the pdf", "in the document", "from the file"],
    }
    for tool, keywords in patterns.items():
        if any(kw in lower for kw in keywords):
            return tool
    return "general"
