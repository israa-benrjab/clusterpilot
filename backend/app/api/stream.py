import json
from collections.abc import Iterator

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse

from app.k8s.client import get_dynamic_client

router = APIRouter(prefix="/api/stream", tags=["stream"])


def _encode(event: dict) -> str:
    obj = event["object"].to_dict()
    meta = obj.get("metadata", {})
    meta.pop("managedFields", None)
    return f"event: {event['type']}\ndata: {json.dumps(obj)}\n\n"


@router.get("/{kind}")
def watch_kind(
    kind: str,
    namespace: str | None = Query(default=None),
) -> StreamingResponse:
    dyn = get_dynamic_client()
    needle = kind.lower()
    resource = None
    for res in dyn.resources.search():
        name = (getattr(res, "name", None) or "").lower()
        rkind = (getattr(res, "kind", None) or "").lower()
        if "/" in name:
            continue
        if name == needle or rkind == needle:
            resource = res
            break
    if resource is None:
        raise HTTPException(status_code=404, detail=f"unknown kind: {kind}")

    def gen() -> Iterator[str]:
        kwargs: dict[str, str] = {}
        if resource.namespaced:
            kwargs["namespace"] = namespace or "default"
        for event in resource.watch(**kwargs):
            yield _encode(event)

    return StreamingResponse(gen(), media_type="text/event-stream")
