from kubernetes.dynamic import DynamicClient


def list_kinds(dyn: DynamicClient) -> list[dict]:
    out: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for resource in dyn.resources.search():
        key = (resource.group_version, resource.kind)
        if key in seen:
            continue
        seen.add(key)
        out.append(
            {
                "kind": resource.kind,
                "api_version": resource.group_version,
                "plural": resource.name,
                "namespaced": resource.namespaced,
                "verbs": sorted(resource.verbs) if resource.verbs else [],
            }
        )
    out.sort(key=lambda r: (r["kind"], r["api_version"]))
    return out
