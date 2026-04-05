from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from config import Config
from routers import auth, pdfs, chat, audio, quiz, progress
import signal
import sys
import logging

logger = logging.getLogger(__name__)

# ======= Lifespan Events =======
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown"""
    # Startup
    print("Starting FastAPI application...")
    try:
        from services.global_corpus_service import sync_global_corpus
        result = sync_global_corpus()
        logger.info("Global corpus sync at startup: %s", result)
        print(f"Global corpus sync complete: {result}")
    except Exception as e:
        logger.warning("Global corpus sync failed at startup (non-fatal): %s", e)
        print(f"Global corpus sync skipped: {e}")
    print("Application startup complete.")
    yield
    # Shutdown
    print("Shutting down FastAPI application...")
    print("Application shutdown complete.")

# ======= Initialize FastAPI app & CORS =======
app = FastAPI(lifespan=lifespan)

# CRITICAL: CORS middleware must allow all origins during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins (change in production)
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods including OPTIONS
    allow_headers=["*"],  # Allow all headers
    expose_headers=["*"],  # Expose all headers
)

# ======= Register routes =======
app.include_router(auth.router, prefix="/auth", tags=["Authentication"])
app.include_router(pdfs.router, prefix="/pdfs", tags=["PDF Management"])
app.include_router(chat.router, prefix="/chat", tags=["Chatbot"])
app.include_router(audio.router, prefix="/audio", tags=["Speech Services"])
app.include_router(quiz.router, prefix="/quiz", tags=["Quiz"])
app.include_router(progress.router, prefix="/progress", tags=["Progress Tracking"])

# ======= Run with: uvicorn backend.server:app --reload --port 5050 =======

