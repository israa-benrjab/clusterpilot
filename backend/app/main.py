from fastapi import FastAPI

from app.core.config import settings

app = FastAPI(title="clusterpilot", version="0.1.0")


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok", "log_level": settings.log_level}
