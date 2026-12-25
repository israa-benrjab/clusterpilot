from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.core.deps import get_current_user
from app.db.models import User
from app.main import app


def _fake_user():
    return User(
        id=1,
        username="tester",
        password_hash="x",
        role="admin",
        namespaces=["*"],
    )


def test_troubleshoot_returns_diagnosis_and_manual_fix(monkeypatch):
    app.dependency_overrides[get_current_user] = _fake_user
    client = TestClient(app)

    monkeypatch.setattr(
        "app.api.ai.collect_evidence",
        lambda kind, name, ns, user: {
            "kind": "Pod",
            "name": name,
            "namespace": ns,
            "phase": "Running",
            "waiting_reasons": ["CrashLoopBackOff"],
            "restarts": 4,
            "owner_references": [],
            "events": [{"type": "Warning", "reason": "BackOff", "message": "back-off"}],
            "logs_previous": True,
            "logs": "crashing",
        },
    )
    monkeypatch.setattr(
        "app.api.ai.diagnose_evidence",
        lambda evidence: {
            "diagnosis": "Container exits immediately",
            "root_cause": "Command exits with code 1",
            "suggested_fixes": [
                {
                    "title": "Fix container command",
                    "description": "Update the image/command so it stays running",
                    "action": "manual",
                }
            ],
        },
    )

    r = client.post(
        "/ai/troubleshoot",
        json={"kind": "pod", "name": "crashloop-demo", "namespace": "demo"},
    )
    app.dependency_overrides.clear()
    assert r.status_code == 200
    body = r.json()
    assert body["root_cause"] == "Command exits with code 1"
    assert len(body["suggested_fixes"]) == 1
    assert body["suggested_fixes"][0]["plan"] is None


def test_troubleshoot_creates_plan_for_actionable_fix(monkeypatch):
    app.dependency_overrides[get_current_user] = _fake_user
    client = TestClient(app)

    monkeypatch.setattr(
        "app.api.ai.collect_evidence",
        lambda kind, name, ns, user: {
            "kind": "Pod",
            "name": name,
            "namespace": ns,
            "phase": "Failed",
            "waiting_reasons": ["ImagePullBackOff"],
            "restarts": 0,
            "owner_references": [],
            "events": [],
            "logs_previous": False,
            "logs": "",
        },
    )
    monkeypatch.setattr(
        "app.api.ai.diagnose_evidence",
        lambda evidence: {
            "diagnosis": "Image cannot be pulled",
            "root_cause": "Invalid image tag",
            "suggested_fixes": [
                {
                    "title": "Delete broken pod",
                    "description": "Delete the failing pod",
                    "action": "delete",
                    "kind": "pod",
                    "name": "badimage-demo",
                    "namespace": "demo",
                }
            ],
        },
    )
    monkeypatch.setattr(
        "app.api.ai.create_plan_record",
        lambda payload, user, db: SimpleNamespace(
            id=42,
            action=payload.action,
            kind=payload.kind,
            namespace=payload.namespace,
            name=payload.name,
            risk_tier="destructive",
            payload_hash="abc",
            preview={"summary": "Delete pod/badimage-demo in demo"},
            dry_run_result={"status": "ok"},
            status="pending",
            requires_name_confirmation=True,
            expires_at="2026-12-25T00:00:00Z",
            created_at="2026-12-25T00:00:00Z",
            executed_at=None,
            audit_event_id=None,
        ),
    )

    r = client.post(
        "/ai/troubleshoot",
        json={"kind": "pod", "name": "badimage-demo", "namespace": "demo"},
    )
    app.dependency_overrides.clear()
    assert r.status_code == 200
    body = r.json()
    fix = body["suggested_fixes"][0]
    assert fix["plan"]["id"] == 42
    assert fix["plan"]["risk_tier"] == "destructive"
