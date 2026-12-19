from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.main import app


class _Field:
    def __init__(self, data):
        self._data = data

    def to_dict(self):
        return self._data


class _ListResult:
    def __init__(self, items):
        self.items = [_Field(i) for i in items]


def _dyn_with(resource):
    return SimpleNamespace(resources=SimpleNamespace(search=lambda: [resource]))


def test_list_objects(monkeypatch):
    resource = SimpleNamespace(
        kind="Pod",
        name="pods",
        namespaced=True,
        get=lambda **kw: _ListResult(
            [
                {"metadata": {"name": "nginx-1", "namespace": kw["namespace"]}},
                {"metadata": {"name": "nginx-2", "namespace": kw["namespace"]}},
            ]
        ),
    )
    monkeypatch.setattr(
        "app.api.resources.get_dynamic_client", lambda: _dyn_with(resource)
    )

    client = TestClient(app)
    r = client.get("/api/resources/pods", params={"namespace": "demo"})
    assert r.status_code == 200
    body = r.json()
    assert body["kind"] == "pods"
    assert body["namespace"] == "demo"
    assert len(body["items"]) == 2


def test_list_objects_by_singular_kind(monkeypatch):
    resource = SimpleNamespace(
        kind="Pod",
        name="pods",
        namespaced=True,
        get=lambda **kw: _ListResult([]),
    )
    monkeypatch.setattr(
        "app.api.resources.get_dynamic_client", lambda: _dyn_with(resource)
    )

    client = TestClient(app)
    r = client.get("/api/resources/Pod", params={"namespace": "demo"})
    assert r.status_code == 200


def test_unknown_kind_404(monkeypatch):
    dyn = SimpleNamespace(resources=SimpleNamespace(search=lambda: []))
    monkeypatch.setattr("app.api.resources.get_dynamic_client", lambda: dyn)

    client = TestClient(app)
    r = client.get("/api/resources/doesnotexist")
    assert r.status_code == 404


def test_get_object_namespaced(monkeypatch):
    resource = SimpleNamespace(
        kind="Deployment",
        name="deployments",
        namespaced=True,
        get=lambda **kw: _Field(
            {"metadata": {"name": kw["name"], "namespace": kw["namespace"]}}
        ),
    )
    monkeypatch.setattr(
        "app.api.resources.get_dynamic_client", lambda: _dyn_with(resource)
    )

    client = TestClient(app)
    r = client.get("/api/resources/deployments/demo/nginx")
    assert r.status_code == 200
    assert r.json()["metadata"]["name"] == "nginx"


def test_get_object_cluster_scoped(monkeypatch):
    calls: dict = {}

    def get(**kw):
        calls.update(kw)
        return _Field({"metadata": {"name": kw["name"]}})

    resource = SimpleNamespace(
        kind="Node",
        name="nodes",
        namespaced=False,
        get=get,
    )
    monkeypatch.setattr(
        "app.api.resources.get_dynamic_client", lambda: _dyn_with(resource)
    )

    client = TestClient(app)
    r = client.get("/api/resources/nodes/default/node-1")
    assert r.status_code == 200
    assert "namespace" not in calls
    assert calls["name"] == "node-1"


def test_get_events(monkeypatch):
    class _Event:
        def __init__(self, reason):
            self._reason = reason

        def to_dict(self):
            return {"reason": self._reason}

    core = SimpleNamespace(
        list_namespaced_event=lambda **kw: SimpleNamespace(
            items=[_Event("Scheduled"), _Event("BackOff")]
        )
    )
    monkeypatch.setattr("app.api.resources.get_core_v1", lambda: core)

    client = TestClient(app)
    r = client.get("/api/resources/pods/demo/crashloop-demo/events")
    assert r.status_code == 200
    assert [e["reason"] for e in r.json()] == ["Scheduled", "BackOff"]
