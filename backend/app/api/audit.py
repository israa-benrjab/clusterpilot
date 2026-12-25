from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.models import AuditEvent, Snapshot, User
from app.db.session import get_db
from app.k8s.executor import undo_snapshot

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("")
def list_audit(
    user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
    username: str | None = Query(default=None),
    source: str | None = Query(default=None),
    risk_tier: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[dict]:
    stmt = select(AuditEvent).order_by(AuditEvent.id.desc()).limit(limit)
    if username:
        stmt = stmt.where(AuditEvent.username == username)
    if source:
        stmt = stmt.where(AuditEvent.source == source)
    if risk_tier:
        stmt = stmt.where(AuditEvent.risk_tier == risk_tier)

    rows = db.scalars(stmt).all()
    return [
        {
            "id": r.id,
            "timestamp": r.timestamp.isoformat() if r.timestamp else None,
            "user_id": r.user_id,
            "username": r.username,
            "source": r.source,
            "method": r.method,
            "path": r.path,
            "risk_tier": r.risk_tier,
            "plan_id": r.plan_id,
            "status": r.status,
            "status_code": r.status_code,
            "error": r.error,
        }
        for r in rows
    ]


@router.post("/{event_id}/undo")
def undo_audit_event(
    event_id: int,
    user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict:
    event = db.get(AuditEvent, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Audit event not found")

    snaps = db.scalars(select(Snapshot).where(Snapshot.audit_event_id == event_id)).all()
    if not snaps:
        raise HTTPException(status_code=400, detail="No snapshots to undo for this event")

    undone = 0
    for snap in snaps:
        if snap.undone:
            continue
        undo_snapshot(snap)
        snap.undone = True
        undone += 1

    db.commit()
    return {"status": "ok", "event_id": event_id, "snapshots_undone": undone}
