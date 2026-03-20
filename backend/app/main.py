from __future__ import annotations
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.api.routes import auth, chat, quiz, tools

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(levelname)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logging.info("🚀 AI Academic Platform API starting...")
    yield
    logging.info("👋 Shutting down...")


app = FastAPI(
    title="AI Academic Platform API",
    version="2.0.0",
    description="Production-grade AI-powered academic SaaS platform",
    lifespan=lifespan,
)

# CORS
s = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=s.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(auth.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(quiz.router, prefix="/api")
app.include_router(tools.router, prefix="/api")


@app.get("/")
async def root():
    return {"status": "ok", "service": "AI Academic Platform", "version": "2.0.0"}


@app.get("/health")
async def health():
    return {"status": "healthy"}
