from datetime import UTC, datetime

from fastapi import HTTPException

from app.k8s.resolver import resolve_resource
from app.safety.policy import MAX_PLAN_OBJECTS, clean_manifest


def _get_obj(resource, name: str, namespace: str | None):
    try:
        if resource.namespaced:
            return resource.get(name=name, namespace=namespace)
        return resource.get(name=name)
    except Exception:  # noqa: BLE001
        return None


def _patch(resource, body: dict, name: str, namespace: str | None, dry_run: bool = False):
    kwargs = {"name": name, "body": body, "content_type": "application/merge-patch+json"}
    if resource.namespaced:
        kwargs["namespace"] = namespace
    if dry_run:
        kwargs["dry_run"] = "All"
    return resource.patch(**kwargs)


def _create(resource, body: dict, namespace: str | None, dry_run: bool = False):
    kwargs = {"body": body}
    if resource.namespaced:
        kwargs["namespace"] = namespace
    if dry_run:
        kwargs["dry_run"] = "All"
    return resource.create(**kwargs)


def _delete(resource, name: str, namespace: str | None, dry_run: bool = False):
    kwargs = {"name": name}
    if resource.namespaced:
        kwargs["namespace"] = namespace
    if dry_run:
        kwargs["dry_run"] = "All"
    return resource.delete(**kwargs)


def _ensure_meta(body: dict, resource, name: str | None, namespace: str | None) -> tuple[dict, str]:
    b = dict(body)
    b.setdefault("apiVersion", getattr(resource, "group_version", None))
    b.setdefault("kind", getattr(resource, "kind", None))
    meta = dict(b.get("metadata") or {})
    obj_name = name or meta.get("name")
    if not obj_name:
        raise HTTPException(status_code=400, detail="resource name is required")
    meta["name"] = obj_name
    if resource.namespaced and namespace:
        meta["namespace"] = namespace
    b["metadata"] = meta
    return b, obj_name


def build_dry_run(
    action: str, kind: str, namespace: str | None, name: str | None, payload: dict
) -> dict:
    resource = resolve_resource(kind)
    ns = namespace if resource.namespaced else None
    existing = _get_obj(resource, name, ns) if name else None

    if action == "apply":
        manifest = payload.get("manifest") or {}
        if not isinstance(manifest, dict):
            raise HTTPException(status_code=400, detail="manifest must be an object")
        body, obj_name = _ensure_meta(manifest, resource, name, ns)
        if existing is not None:
            result_obj = _patch(resource, body, obj_name, ns, dry_run=True)
            existed = True
            existing_clean = clean_manifest(existing.to_dict())
        else:
            result_obj = _create(resource, body, ns, dry_run=True)
            existed = False
            existing_clean = None
        dry_dict = clean_manifest(result_obj.to_dict())
        preview = {
            "summary": f"{'Update' if existed else 'Create'} {kind}/{obj_name}"
            + (f" in {ns}" if ns else ""),
            "action_type": "update" if existed else "create",
            "namespace": ns,
            "name": obj_name,
            "affected_objects": [{"kind": kind, "namespace": ns, "name": obj_name}],
        }
        affected = [
            {
                "kind": kind,
                "namespace": ns,
                "name": obj_name,
                "existed": existed,
                "manifest": existing_clean,
            }
        ]
        return {
            "resource": resource,
            "affected": affected,
            "preview": preview,
            "dry_run_result": {"status": "ok", "object": dry_dict},
        }

    if action == "patch":
        patch_body = payload.get("patch") or {}
        if not isinstance(patch_body, dict) or not patch_body:
            raise HTTPException(status_code=400, detail="patch must be a non-empty object")
        if not name:
            raise HTTPException(status_code=400, detail="name is required for patch")
        if existing is None:
            raise HTTPException(status_code=404, detail=f"{kind}/{name} not found")
        result_obj = _patch(resource, patch_body, name, ns, dry_run=True)
        preview = {
            "summary": f"Patch {kind}/{name}" + (f" in {ns}" if ns else ""),
            "namespace": ns,
            "name": name,
            "patch": patch_body,
            "affected_objects": [{"kind": kind, "namespace": ns, "name": name}],
        }
        affected = [
            {
                "kind": kind,
                "namespace": ns,
                "name": name,
                "existed": True,
                "manifest": clean_manifest(existing.to_dict()),
            }
        ]
        return {
            "resource": resource,
            "affected": affected,
            "preview": preview,
            "dry_run_result": {"status": "ok", "object": clean_manifest(result_obj.to_dict())},
        }

    if action == "scale":
        replicas = payload.get("replicas")
        if replicas is None or replicas < 0:
            raise HTTPException(status_code=400, detail="replicas must be >= 0")
        if not name:
            raise HTTPException(status_code=400, detail="name is required for scale")
        if existing is None:
            raise HTTPException(status_code=404, detail=f"{kind}/{name} not found")
        patch_body = {"spec": {"replicas": replicas}}
        result_obj = _patch(resource, patch_body, name, ns, dry_run=True)
        old_replicas = (existing.to_dict().get("spec") or {}).get("replicas")
        preview = {
            "summary": f"Scale {kind}/{name} from {old_replicas} to {replicas} replicas"
            + (f" in {ns}" if ns else ""),
            "namespace": ns,
            "name": name,
            "old_replicas": old_replicas,
            "new_replicas": replicas,
            "affected_objects": [{"kind": kind, "namespace": ns, "name": name}],
        }
        affected = [
            {
                "kind": kind,
                "namespace": ns,
                "name": name,
                "existed": True,
                "manifest": clean_manifest(existing.to_dict()),
            }
        ]
        return {
            "resource": resource,
            "affected": affected,
            "preview": preview,
            "dry_run_result": {"status": "ok", "object": clean_manifest(result_obj.to_dict())},
        }

    if action == "rollout_restart":
        if not name:
            raise HTTPException(status_code=400, detail="name is required for rollout_restart")
        if existing is None:
            raise HTTPException(status_code=404, detail=f"{kind}/{name} not found")
        now = datetime.now(UTC).isoformat()
        patch_body = {
            "spec": {
                "template": {
                    "metadata": {"annotations": {"kubectl.kubernetes.io/restartedAt": now}}
                }
            }
        }
        result_obj = _patch(resource, patch_body, name, ns, dry_run=True)
        preview = {
            "summary": f"Restart rollout for {kind}/{name}" + (f" in {ns}" if ns else ""),
            "namespace": ns,
            "name": name,
            "affected_objects": [{"kind": kind, "namespace": ns, "name": name}],
        }
        affected = [
            {
                "kind": kind,
                "namespace": ns,
                "name": name,
                "existed": True,
                "manifest": clean_manifest(existing.to_dict()),
            }
        ]
        return {
            "resource": resource,
            "affected": affected,
            "preview": preview,
            "dry_run_result": {"status": "ok", "object": clean_manifest(result_obj.to_dict())},
        }

    if action == "delete":
        if not name:
            raise HTTPException(status_code=400, detail="name is required for delete")
        if existing is None:
            raise HTTPException(status_code=404, detail=f"{kind}/{name} not found")
        _delete(resource, name, ns, dry_run=True)
        preview = {
            "summary": f"Delete {kind}/{name}" + (f" in {ns}" if ns else ""),
            "namespace": ns,
            "name": name,
            "affected_objects": [{"kind": kind, "namespace": ns, "name": name}],
        }
        affected = [
            {
                "kind": kind,
                "namespace": ns,
                "name": name,
                "existed": True,
                "manifest": clean_manifest(existing.to_dict()),
            }
        ]
        return {
            "resource": resource,
            "affected": affected,
            "preview": preview,
            "dry_run_result": {"status": "ok", "deleted": name},
        }

    if action == "delete_by_selector":
        selector = (payload.get("label_selector") or "").strip()
        if not selector:
            raise HTTPException(status_code=400, detail="label_selector must not be empty")
        if resource.namespaced:
            result = resource.get(namespace=ns, label_selector=selector)
        else:
            result = resource.get(label_selector=selector)
        items = result.items
        if len(items) > MAX_PLAN_OBJECTS:
            raise HTTPException(
                status_code=400,
                detail=f"Blast radius exceeded: {len(items)} objects > {MAX_PLAN_OBJECTS}",
            )
        if not items:
            raise HTTPException(status_code=400, detail="No objects match selector")
        affected = []
        for item in items:
            d = item.to_dict()
            meta = d.get("metadata") or {}
            iname = meta.get("name")
            _delete(resource, iname, ns, dry_run=True)
            affected.append(
                {
                    "kind": kind,
                    "namespace": ns if resource.namespaced else None,
                    "name": iname,
                    "existed": True,
                    "manifest": clean_manifest(d),
                }
            )
        preview = {
            "summary": f"Delete {len(affected)} {kind} objects matching {selector}"
            + (f" in {ns}" if ns else ""),
            "namespace": ns,
            "label_selector": selector,
            "affected_objects": [
                {"kind": a["kind"], "namespace": a["namespace"], "name": a["name"]}
                for a in affected
            ],
        }
        return {
            "resource": resource,
            "affected": affected,
            "preview": preview,
            "dry_run_result": {"status": "ok", "count": len(affected)},
        }

    raise HTTPException(status_code=400, detail=f"Unsupported action: {action}")


def execute_action(
    action: str,
    resource,
    namespace: str | None,
    name: str | None,
    payload: dict,
    affected: list[dict],
) -> dict:
    ns = namespace if resource.namespaced else None

    if action == "apply":
        manifest = payload.get("manifest") or {}
        body, obj_name = _ensure_meta(manifest, resource, name, ns)
        existed = affected[0]["existed"] if affected else False
        if existed:
            _patch(resource, body, obj_name, ns, dry_run=False)
            return {"status": "ok", "action": "apply", "operation": "update", "name": obj_name}
        _create(resource, body, ns, dry_run=False)
        return {"status": "ok", "action": "apply", "operation": "create", "name": obj_name}

    if action == "patch":
        patch_body = payload.get("patch") or {}
        _patch(resource, patch_body, name, ns, dry_run=False)
        return {"status": "ok", "action": "patch", "name": name}

    if action == "scale":
        replicas = payload.get("replicas")
        _patch(resource, {"spec": {"replicas": replicas}}, name, ns, dry_run=False)
        return {"status": "ok", "action": "scale", "name": name, "replicas": replicas}

    if action == "rollout_restart":
        now = datetime.now(UTC).isoformat()
        _patch(
            resource,
            {
                "spec": {
                    "template": {
                        "metadata": {"annotations": {"kubectl.kubernetes.io/restartedAt": now}}
                    }
                }
            },
            name,
            ns,
            dry_run=False,
        )
        return {"status": "ok", "action": "rollout_restart", "name": name}

    if action == "delete":
        _delete(resource, name, ns, dry_run=False)
        return {"status": "ok", "action": "delete", "name": name}

    if action == "delete_by_selector":
        deleted = []
        for item in affected:
            _delete(resource, item["name"], ns, dry_run=False)
            deleted.append(item["name"])
        return {"status": "ok", "action": "delete_by_selector", "deleted": deleted}

    raise HTTPException(status_code=400, detail=f"Unsupported action: {action}")


def undo_snapshot(snapshot) -> None:
    resource = resolve_resource(snapshot.kind)
    ns = snapshot.namespace if resource.namespaced else None

    if snapshot.existed and snapshot.manifest:
        manifest = snapshot.manifest
        try:
            _patch(resource, manifest, snapshot.name, ns, dry_run=False)
        except Exception:  # noqa: BLE001
            _create(resource, manifest, ns, dry_run=False)
        return

    if not snapshot.existed:
        try:
            _delete(resource, snapshot.name, ns, dry_run=False)
        except Exception:  # noqa: BLE001
            pass
