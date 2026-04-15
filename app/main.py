import os
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from dotenv import load_dotenv

from app.api.todos import router as todos_router
from app.db.mongo import mongo

# -------------------------------
# 🔧 Paths (IMPORTANT)
# -------------------------------
BASE_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = BASE_DIR / "templates"
STATIC_DIR = BASE_DIR / "static"

# -------------------------------
# 🌱 Env Load
# -------------------------------
load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://127.0.0.1:27017")
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "todo_app")

# -------------------------------
# 🔄 Lifespan (DB Connect/Close)
# -------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("🚀 Connecting to MongoDB...")
    mongo.connect(MONGO_URI, MONGO_DB_NAME)
    yield
    print("🛑 Closing MongoDB connection...")
    mongo.close()

# -------------------------------
# 🚀 App Init
# -------------------------------
app = FastAPI(
    title="FocusFlow Planner API",
    version="1.0.0",
    lifespan=lifespan
)

# -------------------------------
# 🌐 CORS
# -------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "*",  # change to your domain later
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------
# ⏱️ Request Timer Middleware
# -------------------------------
@app.middleware("http")
async def request_timer_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = round((time.perf_counter() - start) * 1000, 2)
    response.headers["X-Process-Time-Ms"] = str(duration)
    return response

# -------------------------------
# ❌ Global Error Handler
# -------------------------------
@app.middleware("http")
async def error_handler_middleware(request: Request, call_next):
    try:
        return await call_next(request)
    except Exception as exc:
        return JSONResponse(
            status_code=500,
            content={
                "detail": "Internal server error",
                "error": str(exc),
            },
        )

# -------------------------------
# 📁 Static & Templates
# -------------------------------
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# -------------------------------
# 🔗 Routes
# -------------------------------
app.include_router(todos_router)

# -------------------------------
# 🏠 Home Route (Frontend)
# -------------------------------
@app.get("/")
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

# -------------------------------
# ❤️ Health Check (Render uses this)
# -------------------------------
@app.get("/health")
async def health():
    return {"status": "ok"}

# -------------------------------
# 🐞 Debug Route (VERY USEFUL)
# -------------------------------
@app.get("/debug")
async def debug():
    return {
        "templates_path": str(TEMPLATES_DIR),
        "static_path": str(STATIC_DIR),
        "mongo_connected": mongo.database is not None,
    }