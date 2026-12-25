import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

from app.api.ai import router as ai_router
from app.api.audit import router as audit_router
from app.api.auth import router as auth_router
from app.api.logs import router as logs_router
from app.api.plans import router as plans_router
from app.api.resources import router as resources_router
from app.api.stream import router as stream_router
from app.core.audit import AuditMiddleware
from app.core.config import settings
from app.db.seed import seed_admin
from app.db.session import SessionLocal

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

EXCLUDED_PREFIXES = (
    "auth",
    "api",
    "ai",
    "plans",
    "audit",
    "healthz",
    "docs",
    "openapi.json",
    "redoc",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    db = SessionLocal()
    try:
        seed_admin(db)
    finally:
        db.close()
    yield


app = FastAPI(title="clusterpilot", version="0.8.0", lifespan=lifespan)
app.add_middleware(AuditMiddleware)

app.include_router(auth_router)
app.include_router(resources_router)
app.include_router(logs_router)
app.include_router(stream_router)
app.include_router(audit_router)
app.include_router(plans_router)
app.include_router(ai_router)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok", "log_level": settings.log_level}


@app.get("/assets/{asset_path:path}")
def serve_asset(asset_path: str):
    assets_dir = (DIST / "assets").resolve()
    candidate = (assets_dir / asset_path).resolve()
    if assets_dir in candidate.parents and candidate.is_file():
        return FileResponse(candidate, headers={"Cache-Control": "public, max-age=3600"})
    raise HTTPException(status_code=404, detail="Asset not found")


@app.get("/")
def serve_spa_root():
    index_file = DIST / "index.html"
    if not index_file.is_file():
        raise HTTPException(status_code=404, detail="Frontend build not found")
    return FileResponse(index_file, headers={"Cache-Control": "no-cache"})


@app.get("/{full_path:path}")
def serve_spa_fallback(full_path: str):
    first_segment = full_path.split("/", 1)[0]
    if first_segment in EXCLUDED_PREFIXES or first_segment == "assets":
        raise HTTPException(status_code=404, detail="Not found")

    if not DIST.exists():
        raise HTTPException(status_code=404, detail="Frontend build not found")

    dist_resolved = DIST.resolve()
    candidate = (DIST / full_path).resolve()
    if candidate.is_file() and dist_resolved in candidate.parents:
        return FileResponse(candidate)

    index_file = DIST / "index.html"
    if index_file.is_file():
        return FileResponse(index_file, headers={"Cache-Control": "no-cache"})
    raise HTTPException(status_code=404, detail="Frontend build not found")
