from __future__ import annotations
import logging
from supabase import create_client, Client
from app.core.config import get_settings

logger = logging.getLogger(__name__)
_client: Client | None = None


def get_db() -> Client:
    global _client
    if _client is None:
        s = get_settings()
        if not s.supabase_url or not s.supabase_service_key:
            raise RuntimeError(
                "Supabase not configured. Set SUPABASE_URL and SUPABASE_SERVICE_KEY in your .env file."
            )
        _client = create_client(s.supabase_url, s.supabase_service_key)
        logger.info("Supabase client initialized")
    return _client
