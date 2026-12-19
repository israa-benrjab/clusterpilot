from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.security import hash_password
from app.db.models import User
from app.db.session import SessionLocal
from app.main import app


def _ensure_user(username: str, password: str, role: str, namespaces: list[str]) -> None:
    db = SessionLocal()
    try:
        existing = db.scalar(select(User).where(User.username == username))
        if existing is None:
            db.add(
                User(
                    username=username,
                    password_hash=hash_password(password),
                    role=role,
                    namespaces=namespaces,
                )
            )
            db.commit()
    finally:
        db.close()


def test_login_refresh_logout():
    with TestClient(app) as client:
        r = client.post("/auth/login", json={"username": "admin", "password": "admin"})
        assert r.status_code == 200
        body = r.json()
        assert "access_token" in body
        assert body["user"]["role"] == "admin"

        r2 = client.post("/auth/refresh")
        assert r2.status_code == 200
        assert "access_token" in r2.json()

        r3 = client.post("/auth/logout")
        assert r3.status_code == 200

        r4 = client.post("/auth/refresh")
        assert r4.status_code == 401


def test_wrong_password():
    with TestClient(app) as client:
        r = client.post("/auth/login", json={"username": "admin", "password": "wrong"})
        assert r.status_code == 401


def test_viewer_cannot_read_audit():
    _ensure_user("viewer1", "viewerpass", "viewer", ["demo"])
    with TestClient(app) as client:
        login = client.post(
            "/auth/login",
            json={"username": "viewer1", "password": "viewerpass"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]
        r = client.get("/audit", headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 403


def test_admin_can_read_audit():
    with TestClient(app) as client:
        login = client.post("/auth/login", json={"username": "admin", "password": "admin"})
        token = login.json()["access_token"]
        r = client.get("/audit", headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 200
        assert isinstance(r.json(), list)
