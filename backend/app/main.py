
import asyncio
import inspect
import logging
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.storage import UPLOAD_ROOT, ensure_upload_dirs
from app.db.session import SessionLocal, get_db
from app.services import expiry_service

logger = logging.getLogger("aharaloop")


async def _expiry_background_loop(stop_event: asyncio.Event) -> None:
    while not stop_event.is_set():
        try:
            db = SessionLocal()
            try:
                result = expiry_service.run_expiry_sweep(db)
                if result["expired_listings"] or result["expired_reservations"]:
                    logger.info("Expiry sweep completed: %s", result)
            finally:
                db.close()
        except Exception as exc:
            logger.exception("Expiry sweep error: %s", exc)
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=60.0)
        except asyncio.TimeoutError:
            continue


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_upload_dirs()
    if settings.is_serverless:
        yield
        return

    stop_event = asyncio.Event()
    task = asyncio.create_task(_expiry_background_loop(stop_event))
    try:
        yield
    finally:
        stop_event.set()
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


fastapi_kwargs: dict = {
    "title": settings.APP_NAME,
    "description": "Food Redistribution Platform",
    "version": "0.1.0",
    "lifespan": lifespan,
}
if "telemetry" in inspect.signature(FastAPI.__init__).parameters:
    # Vercel's Python runtime injects an older opentelemetry._logs.get_logger
    # alongside active global providers, causing FastAPI's native telemetry to
    # raise TypeError on ASGI requests when left enabled.
    fastapi_kwargs["telemetry"] = {
        "tracing": False,
        "metrics": False,
        "logs": False,
        "operation_spans": False,
        "auto_configure": False,
    }

app = FastAPI(**fastapi_kwargs)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response


ensure_upload_dirs()
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_ROOT)), name="uploads")

app.include_router(
    api_router,
    prefix="/api/v1",
)


@app.get("/")
def root():
    return {
        "message": "Welcome to AharaLoop API",
        "status": "running",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "application": settings.APP_NAME,
    }


@app.get("/health/db")
def database_health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected",
        }

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed",
        ) from exc


@app.get("/health/postgis")
def postgis_health(db: Session = Depends(get_db)):
    try:
        result = db.execute(
            text("SELECT PostGIS_Full_Version()")
        ).scalar_one()

        return {
            "status": "healthy",
            "postgis_version": result,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="PostGIS connection failed",
        ) from exc
