import copy
import hashlib
import json
from typing import Any

from fastapi import HTTPException, status

PROTECTED_NAMESPACES = {
    "kube-system",
    "kube-public",
    "kube-node-lease",
    "clusterpilot-system",
}

BLOCKED_WRITE_KINDS = {
    "clusterrole",
    "clusterroles",
    "clusterrolebinding",
    "clusterrolebindings",
    "customresourcedefinition",
    "customresourcedefinitions",
    "node",
    "nodes",
}

BLOCKED_DELETE_KINDS = {
    "customresourcedefinition",
    "customresourcedefinitions",
    "node",
    "nodes",
}

MAX_PLAN_OBJECTS = 10
PLAN_TTL_SECONDS = 300

ROLE_ORDER = {"viewer": 0, "developer": 1, "operator": 2, "admin": 3}


def role_rank(role: str) -> int:
    return ROLE_ORDER.get(role, -1)


def check_action_permission(
    user,
    action: str,
    kind: str,
    namespace: str | None,
    replicas: int | None = None,
) -> str:
    destructive = action in {"delete", "delete_by_selector"} or (
        action == "scale" and replicas == 0
    )
    risk_tier = "destructive" if destructive else "write"

    if user.role == "viewer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Viewer cannot perform write actions",
        )

    if risk_tier == "destructive" and user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Destructive action requires admin",
        )

    if risk_tier == "write":
        if user.role == "developer":
            if not namespace:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Developer requires an explicit namespace",
                )
            allowed = user.namespaces or []
            if "*" not in allowed and namespace not in allowed:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Namespace {namespace} not allowed",
                )
        elif user.role not in {"operator", "admin"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role",
            )

    if namespace and namespace in PROTECTED_NAMESPACES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Namespace {namespace} is protected",
        )

    k = kind.lower()
    if action in {"delete", "delete_by_selector"} and k in BLOCKED_DELETE_KINDS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Deleting kind {kind} is blocked",
        )

    if action not in {"delete", "delete_by_selector"} and k in BLOCKED_WRITE_KINDS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Writing kind {kind} is blocked",
        )

    return risk_tier


def canonical_payload(payload: dict[str, Any]) -> str:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)


def payload_hash(payload: dict[str, Any]) -> str:
    return hashlib.sha256(canonical_payload(payload).encode("utf-8")).hexdigest()


def clean_manifest(obj: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(obj, dict):
        return {}
    d = copy.deepcopy(obj)
    d.pop("status", None)
    meta = d.get("metadata") or {}
    for key in (
        "resourceVersion",
        "uid",
        "creationTimestamp",
        "generation",
        "managedFields",
        "selfLink",
    ):
        meta.pop(key, None)
    annotations = meta.get("annotations")
    if isinstance(annotations, dict):
        annotations.pop("kubectl.kubernetes.io/last-applied-configuration", None)
        if not annotations:
            meta.pop("annotations", None)
    d["metadata"] = meta
    return d
