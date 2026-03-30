from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from config import Config
from routers import auth, pdfs, chat, audio, quiz
import signal
import sys

# ======= Lifespan Events =======
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown"""
    # Startup
    print("🚀 Starting FastAPI application...")
    print("✅ Application startup complete.")
    yield
    # Shutdown
    print("\n🛑 Shutting down FastAPI application...")
    print("✅ Application shutdown complete.")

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

# ======= Run with: uvicorn backend.server:app --reload --port 5050 =======

