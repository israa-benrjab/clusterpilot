import pytest
from fastapi import HTTPException

from app.db.models import User
from app.safety.policy import check_action_permission, payload_hash


def _user(role: str, namespaces=None):
    return User(
        id=1,
        username="u",
        password_hash="x",
        role=role,
        namespaces=namespaces or [],
    )


def test_viewer_cannot_write():
    with pytest.raises(HTTPException) as exc:
        check_action_permission(_user("viewer", ["demo"]), "scale", "deployment", "demo")
    assert exc.value.status_code == 403


def test_developer_limited_namespace():
    u = _user("developer", ["demo"])
    assert check_action_permission(u, "scale", "deployment", "demo", 2) == "write"
    with pytest.raises(HTTPException) as exc:
        check_action_permission(u, "scale", "deployment", "prod", 2)
    assert exc.value.status_code == 403


def test_protected_namespace_blocked():
    u = _user("admin", ["*"])
    with pytest.raises(HTTPException) as exc:
        check_action_permission(u, "delete", "pod", "kube-system")
    assert exc.value.status_code == 403


def test_scale_to_zero_is_destructive():
    u = _user("developer", ["demo"])
    with pytest.raises(HTTPException) as exc:
        check_action_permission(u, "scale", "deployment", "demo", 0)
    assert exc.value.status_code == 403


def test_payload_hash_stable():
    a = {"replicas": 3, "manifest": {"b": 2, "a": 1}}
    b = {"manifest": {"a": 1, "b": 2}, "replicas": 3}
    assert payload_hash(a) == payload_hash(b)
