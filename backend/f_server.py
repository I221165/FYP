from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import Config
from .routes import get_router

# ======= Initialize FastAPI app & CORS =======
app = FastAPI()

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
app.include_router(get_router())

# ======= Run with: uvicorn backend.f_server:app --reload --port 5050 =======

