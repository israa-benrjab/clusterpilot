from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

from app.db.models import AuditEvent
from app.db.session import SessionLocal

SKIP_PATHS = {"/healthz", "/readyz", "/metrics", "/docs", "/openapi.json", "/redoc"}


class AuditMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)

        if request.url.path in SKIP_PATHS:
            return response

        method = request.method.upper()
        if method in {"GET", "HEAD", "OPTIONS"}:
            risk = "read"
        elif method == "DELETE":
            risk = "destructive"
        else:
            risk = "write"

        source = "ai" if request.url.path.startswith("/ai") else "ui"

        db = SessionLocal()
        try:
            db.add(
                AuditEvent(
                    user_id=getattr(request.state, "user_id", None),
                    username=getattr(request.state, "username", None),
                    source=source,
                    method=method,
                    path=request.url.path,
                    risk_tier=risk,
                    status="success" if response.status_code < 400 else "error",
                    status_code=response.status_code,
                    error=None if response.status_code < 400 else f"HTTP {response.status_code}",
                )
            )
            db.commit()
        except Exception:  # noqa: BLE001
            db.rollback()
        finally:
            db.close()

        return response
