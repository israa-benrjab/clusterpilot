from fastapi import FastAPI

from app.api.resources import router as resources_router
from app.core.config import settings

app = FastAPI(title="clusterpilot", version="0.1.0")
app.include_router(resources_router)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok", "log_level": settings.log_level}
