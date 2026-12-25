from typing import Any

from pydantic import BaseModel, Field


class ListResourcesArgs(BaseModel):
    kind: str = Field(min_length=1)
    namespace: str | None = None
    label_selector: str | None = None


class GetResourceArgs(BaseModel):
    kind: str = Field(min_length=1)
    name: str = Field(min_length=1)
    namespace: str | None = None


class DescribeResourceArgs(BaseModel):
    kind: str = Field(min_length=1)
    name: str = Field(min_length=1)
    namespace: str | None = None


class GetLogsArgs(BaseModel):
    pod: str = Field(min_length=1)
    namespace: str = "default"
    container: str | None = None
    tail_lines: int = Field(default=100, ge=1, le=2000)


class GetEventsArgs(BaseModel):
    namespace: str = "default"
    involved_object: str | None = None


class ScaleResourceArgs(BaseModel):
    kind: str = "deployment"
    name: str = Field(min_length=1)
    namespace: str = Field(min_length=1)
    replicas: int = Field(ge=0, le=1000)


class RolloutRestartArgs(BaseModel):
    deployment: str = Field(min_length=1)
    namespace: str = Field(min_length=1)


class DeleteResourceArgs(BaseModel):
    kind: str = Field(min_length=1)
    name: str = Field(min_length=1)
    namespace: str | None = None


class ApplyManifestArgs(BaseModel):
    manifest: dict[str, Any]
    namespace: str | None = None


class PatchResourceArgs(BaseModel):
    kind: str = Field(min_length=1)
    name: str = Field(min_length=1)
    namespace: str | None = None
    patch: dict[str, Any]


class ExplainClusterStateArgs(BaseModel):
    pass


TOOL_MODELS: dict[str, tuple[type[BaseModel], str]] = {
    "list_resources": (ListResourcesArgs, "read"),
    "get_resource": (GetResourceArgs, "read"),
    "describe_resource": (DescribeResourceArgs, "read"),
    "get_logs": (GetLogsArgs, "read"),
    "get_events": (GetEventsArgs, "read"),
    "explain_cluster_state": (ExplainClusterStateArgs, "read"),
    "scale_resource": (ScaleResourceArgs, "write"),
    "rollout_restart": (RolloutRestartArgs, "write"),
    "apply_manifest": (ApplyManifestArgs, "write"),
    "patch_resource": (PatchResourceArgs, "write"),
    "delete_resource": (DeleteResourceArgs, "destructive"),
}

TOOL_SCHEMAS: list[dict] = [
    {
        "type": "function",
        "function": {
            "name": "list_resources",
            "description": "List Kubernetes resources of a given kind",
            "parameters": {
                "type": "object",
                "properties": {
                    "kind": {"type": "string"},
                    "namespace": {"type": "string"},
                    "label_selector": {"type": "string"},
                },
                "required": ["kind"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_resource",
            "description": "Get one Kubernetes resource by kind, name, namespace",
            "parameters": {
                "type": "object",
                "properties": {
                    "kind": {"type": "string"},
                    "name": {"type": "string"},
                    "namespace": {"type": "string"},
                },
                "required": ["kind", "name"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "describe_resource",
            "description": "Describe a Kubernetes resource including its events",
            "parameters": {
                "type": "object",
                "properties": {
                    "kind": {"type": "string"},
                    "name": {"type": "string"},
                    "namespace": {"type": "string"},
                },
                "required": ["kind", "name"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_logs",
            "description": "Get logs from a pod",
            "parameters": {
                "type": "object",
                "properties": {
                    "pod": {"type": "string"},
                    "namespace": {"type": "string"},
                    "container": {"type": "string"},
                    "tail_lines": {"type": "integer"},
                },
                "required": ["pod", "namespace"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_events",
            "description": "List Kubernetes events in a namespace",
            "parameters": {
                "type": "object",
                "properties": {
                    "namespace": {"type": "string"},
                    "involved_object": {"type": "string"},
                },
                "required": ["namespace"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "explain_cluster_state",
            "description": "Summarize cluster namespaces and basic workload state",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "scale_resource",
            "description": "Scale a deployment or statefulset to a number of replicas",
            "parameters": {
                "type": "object",
                "properties": {
                    "kind": {"type": "string"},
                    "name": {"type": "string"},
                    "namespace": {"type": "string"},
                    "replicas": {"type": "integer"},
                },
                "required": ["name", "namespace", "replicas"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "rollout_restart",
            "description": "Restart a deployment rollout",
            "parameters": {
                "type": "object",
                "properties": {
                    "deployment": {"type": "string"},
                    "namespace": {"type": "string"},
                },
                "required": ["deployment", "namespace"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "apply_manifest",
            "description": "Create or update a resource from a manifest object",
            "parameters": {
                "type": "object",
                "properties": {
                    "manifest": {"type": "object"},
                    "namespace": {"type": "string"},
                },
                "required": ["manifest"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "patch_resource",
            "description": "Patch an existing Kubernetes resource",
            "parameters": {
                "type": "object",
                "properties": {
                    "kind": {"type": "string"},
                    "name": {"type": "string"},
                    "namespace": {"type": "string"},
                    "patch": {"type": "object"},
                },
                "required": ["kind", "name", "patch"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_resource",
            "description": "Delete a Kubernetes resource by kind, name, namespace",
            "parameters": {
                "type": "object",
                "properties": {
                    "kind": {"type": "string"},
                    "name": {"type": "string"},
                    "namespace": {"type": "string"},
                },
                "required": ["kind", "name"],
            },
        },
    },
]
