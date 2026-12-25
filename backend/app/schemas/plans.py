from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

ActionType = Literal[
    "apply",
    "patch",
    "scale",
    "rollout_restart",
    "delete",
    "delete_by_selector",
]


class PlanCreate(BaseModel):
    action: ActionType
    kind: str = Field(min_length=1, max_length=128)
    namespace: str | None = None
    name: str | None = None
    manifest: dict[str, Any] | None = None
    patch: dict[str, Any] | None = None
    replicas: int | None = Field(default=None, ge=0, le=10000)
    label_selector: str | None = None


class PlanOut(BaseModel):
    id: int
    action: str
    kind: str
    namespace: str | None
    name: str | None
    risk_tier: str
    payload_hash: str
    preview: dict[str, Any]
    dry_run_result: dict[str, Any] | None
    status: str
    requires_name_confirmation: bool
    expires_at: datetime
    created_at: datetime | None
    executed_at: datetime | None
    audit_event_id: int | None

    model_config = {"from_attributes": True}


class ConfirmRequest(BaseModel):
    confirm_name: str | None = None


class ConfirmResponse(BaseModel):
    plan_id: int
    status: str
    result: dict[str, Any]
    audit_event_id: int | None
