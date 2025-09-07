from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import Config
from .routes import get_router

# ======= Initialize FastAPI app & CORS =======
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=Config.CORS_ORIGINS,
    allow_methods=Config.CORS_METHODS,
    allow_headers=Config.CORS_HEADERS,
    allow_credentials=True,
)

# ======= Register routes =======
app.include_router(get_router())

# ======= Run with: uvicorn backend.f_server:app --reload --port 5050 =======

