from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.deps import check_namespace_access, get_current_user
from app.db.models import User
from app.k8s.client import get_core_v1, get_dynamic_client
from app.k8s.discovery import list_kinds as _list_kinds

router = APIRouter(prefix="/api/resources", tags=["resources"])


@router.get("")
def list_kinds(user: User = Depends(get_current_user)) -> list[dict]:
    return _list_kinds(get_dynamic_client())


def _resolve(kind: str):
    dyn = get_dynamic_client()
    needle = kind.lower()
    for resource in dyn.resources.search():
        name = (getattr(resource, "name", None) or "").lower()
        rkind = (getattr(resource, "kind", None) or "").lower()
        if "/" in name:
            continue
        if name == needle or rkind == needle:
            return resource
    raise HTTPException(status_code=404, detail=f"unknown kind: {kind}")


@router.get("/{kind}")
def list_objects(
    kind: str,
    namespace: str | None = Query(default=None),
    label_selector: str | None = Query(default=None),
    field_selector: str | None = Query(default=None),
    user: User = Depends(get_current_user),
) -> dict:
    resource = _resolve(kind)
    if resource.namespaced and not namespace:
        namespace = "default"
    check_namespace_access(user, namespace if resource.namespaced else None)
    kwargs: dict[str, str] = {}
    if resource.namespaced:
        kwargs["namespace"] = namespace  # type: ignore[assignment]
    if label_selector:
        kwargs["label_selector"] = label_selector
    if field_selector:
        kwargs["field_selector"] = field_selector
    try:
        result = resource.get(**kwargs)
        items = [item.to_dict() for item in result.items]
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {
        "kind": kind,
        "namespace": namespace if resource.namespaced else None,
        "items": items,
    }


@router.get("/{kind}/{namespace}/{name}")
def get_object(
    kind: str,
    namespace: str,
    name: str,
    user: User = Depends(get_current_user),
) -> dict:
    resource = _resolve(kind)
    check_namespace_access(user, namespace if resource.namespaced else None)
    try:
        if resource.namespaced:
            obj = resource.get(name=name, namespace=namespace)
        else:
            obj = resource.get(name=name)
        return obj.to_dict()
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{kind}/{namespace}/{name}/events")
def get_object_events(
    kind: str,
    namespace: str,
    name: str,
    user: User = Depends(get_current_user),
) -> list[dict]:
    check_namespace_access(user, namespace)
    core = get_core_v1()
    try:
        events = core.list_namespaced_event(
            namespace=namespace,
            field_selector=f"involvedObject.name={name}",
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return [e.to_dict() for e in events.items]
