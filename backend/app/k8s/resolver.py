from fastapi import HTTPException

from app.k8s.client import get_dynamic_client


def resolve_resource(kind: str):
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
