from contextlib import asynccontextmanager

from fastapi import FastAPI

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


@asynccontextmanager
async def lifespan(app: FastAPI):
    db = SessionLocal()
    try:
        seed_admin(db)
    finally:
        db.close()
    yield


app = FastAPI(title="clusterpilot", version="0.5.0", lifespan=lifespan)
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
