from fastapi import FastAPI

from app.api.logs import router as logs_router
from app.api.resources import router as resources_router
from app.api.stream import router as stream_router
from app.core.config import settings

app = FastAPI(title="clusterpilot", version="0.1.0")
app.include_router(resources_router)
app.include_router(logs_router)
app.include_router(stream_router)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok", "log_level": settings.log_level}
