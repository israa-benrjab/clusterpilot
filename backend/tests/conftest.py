from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.deps import get_current_user
from app.db.models import User
from app.main import app


@pytest.fixture
def fake_dynamic(monkeypatch):
    dyn = MagicMock()
    monkeypatch.setattr("app.k8s.client.get_dynamic_client", lambda: dyn)
    return dyn


@pytest.fixture
def client():
    fake = User(
        id=1,
        username="tester",
        password_hash="x",
        role="admin",
        namespaces=["*"],
    )
    app.dependency_overrides[get_current_user] = lambda: fake
    yield TestClient(app)
    app.dependency_overrides.clear()
