from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.models import AuditEvent, Plan, Snapshot, User
from app.db.session import get_db
from app.k8s.executor import build_dry_run, execute_action
from app.safety.policy import (
    PLAN_TTL_SECONDS,
    check_action_permission,
    payload_hash,
)
from app.schemas.plans import ConfirmRequest, ConfirmResponse, PlanCreate, PlanOut

router = APIRouter(tags=["plans"])


def _plan_payload(payload: PlanCreate) -> dict:
    data: dict = {}
    if payload.action == "apply":
        data["manifest"] = payload.manifest
    elif payload.action == "patch":
        data["patch"] = payload.patch
    elif payload.action == "scale":
        data["replicas"] = payload.replicas
    elif payload.action == "delete_by_selector":
        data["label_selector"] = payload.label_selector
    return data


def create_plan_record(payload: PlanCreate, user: User, db: Session) -> Plan:
    kind = payload.kind.strip()
    namespace = payload.namespace
    action_payload = _plan_payload(payload)

    dry = build_dry_run(payload.action, kind, namespace, payload.name, action_payload)
    resource = dry["resource"]
    resolved_ns = namespace if resource.namespaced else None

    if resource.namespaced and not resolved_ns:
        resolved_ns = "default"
        dry = build_dry_run(payload.action, kind, resolved_ns, payload.name, action_payload)
        resource = dry["resource"]

    risk_tier = check_action_permission(
        user,
        payload.action,
        kind,
        resolved_ns,
        payload.replicas,
    )

    now = datetime.now(UTC)
    plan = Plan(
        user_id=user.id,
        username=user.username,
        action=payload.action,
        kind=kind,
        namespace=resolved_ns,
        name=payload.name,
        label_selector=payload.label_selector,
        payload=action_payload,
        payload_hash=payload_hash(action_payload),
        risk_tier=risk_tier,
        preview=dry["preview"],
        dry_run_result=dry["dry_run_result"],
        status="pending",
        requires_name_confirmation=(risk_tier == "destructive"),
        expires_at=now + timedelta(seconds=PLAN_TTL_SECONDS),
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


@router.post("/api/plans", response_model=PlanOut, status_code=status.HTTP_201_CREATED)
def create_plan(
    payload: PlanCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Plan:
    return create_plan_record(payload, user, db)


@router.get("/plans/{plan_id}", response_model=PlanOut)
def get_plan(
    plan_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Plan:
    plan = db.get(Plan, plan_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    if plan.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    return plan


@router.post("/plans/{plan_id}/cancel", response_model=PlanOut)
def cancel_plan(
    plan_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Plan:
    plan = db.get(Plan, plan_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    if plan.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    if plan.status == "pending":
        plan.status = "cancelled"
        db.commit()
        db.refresh(plan)
    return plan


@router.post("/plans/{plan_id}/confirm", response_model=ConfirmResponse)
def confirm_plan(
    plan_id: int,
    body: ConfirmRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConfirmResponse:
    plan = db.get(Plan, plan_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    if plan.user_id != user.id:
        raise HTTPException(status_code=403, detail="Plan belongs to another user")
    if plan.status != "pending":
        raise HTTPException(status_code=400, detail=f"Plan is {plan.status}")
    if datetime.now(UTC) > plan.expires_at:
        plan.status = "expired"
        db.commit()
        raise HTTPException(status_code=400, detail="Plan expired")
    if payload_hash(plan.payload) != plan.payload_hash:
        raise HTTPException(status_code=400, detail="Plan payload was modified")
    if plan.requires_name_confirmation:
        if (body.confirm_name or "") != (plan.name or ""):
            raise HTTPException(
                status_code=400,
                detail=f"Confirmation requires typing resource name: {plan.name}",
            )

    check_action_permission(
        user,
        plan.action,
        plan.kind,
        plan.namespace,
        (plan.payload or {}).get("replicas"),
    )

    dry = build_dry_run(plan.action, plan.kind, plan.namespace, plan.name, plan.payload or {})
    affected = dry["affected"]

    audit = AuditEvent(
        user_id=user.id,
        username=user.username,
        source="ui",
        method="CONFIRM",
        path=f"/plans/{plan.id}/confirm",
        tool=plan.action,
        arguments=plan.payload,
        risk_tier=plan.risk_tier,
        plan_id=plan.id,
        status="success",
        status_code=200,
    )
    db.add(audit)
    db.flush()

    for item in affected:
        db.add(
            Snapshot(
                audit_event_id=audit.id,
                plan_id=plan.id,
                kind=item["kind"],
                namespace=item.get("namespace"),
                name=item["name"],
                existed=item.get("existed", True),
                manifest=item.get("manifest"),
            )
        )
    db.flush()

    result = execute_action(
        plan.action,
        dry["resource"],
        plan.namespace,
        plan.name,
        plan.payload or {},
        affected,
    )

    audit.result = result
    plan.status = "executed"
    plan.executed_at = datetime.now(UTC)
    plan.audit_event_id = audit.id
    db.commit()

    return ConfirmResponse(
        plan_id=plan.id,
        status=plan.status,
        result=result,
        audit_event_id=audit.id,
    )
