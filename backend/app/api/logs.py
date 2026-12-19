from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.deps import check_namespace_access, get_current_user
from app.db.models import User
from app.k8s.client import get_core_v1

router = APIRouter(prefix="/api/pods", tags=["logs"])


@router.get("/{namespace}/{name}/logs")
def pod_logs(
    namespace: str,
    name: str,
    container: str | None = Query(default=None),
    tail_lines: int = Query(default=200, ge=1, le=10000),
    previous: bool = Query(default=False),
    user: User = Depends(get_current_user),
) -> dict:
    check_namespace_access(user, namespace)
    core = get_core_v1()
    try:
        logs = core.read_namespaced_pod_log(
            name=name,
            namespace=namespace,
            container=container,
            tail_lines=tail_lines,
            previous=previous,
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {"pod": name, "namespace": namespace, "container": container, "logs": logs}
