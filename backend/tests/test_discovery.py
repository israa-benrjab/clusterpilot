from types import SimpleNamespace

from app.k8s.discovery import list_kinds


def test_list_kinds_dedupes():
    r1 = SimpleNamespace(
        group_version="v1",
        kind="Pod",
        name="pods",
        namespaced=True,
        verbs={"get", "list"},
    )
    r2 = SimpleNamespace(
        group_version="v1",
        kind="Pod",
        name="pods",
        namespaced=True,
        verbs={"get", "list"},
    )
    dyn = SimpleNamespace(resources=SimpleNamespace(search=lambda: [r1, r2]))
    out = list_kinds(dyn)  # type: ignore[arg-type]
    assert len(out) == 1
    assert out[0]["kind"] == "Pod"
    assert out[0]["verbs"] == ["get", "list"]
