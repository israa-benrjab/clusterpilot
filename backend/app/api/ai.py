import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.ai.context import SYSTEM_PROMPT, build_cluster_context
from app.ai.llm_client import chat_with_tools
from app.ai.tools import TOOL_MODELS, TOOL_SCHEMAS
from app.api.plans import create_plan_record
from app.core.deps import check_namespace_access, get_current_user
from app.db.models import User
from app.db.session import get_db
from app.k8s.client import get_core_v1
from app.k8s.resolver import resolve_resource
from app.safety.injection import check_prompt, wrap_untrusted
from app.safety.redaction import redact
from app.schemas.plans import PlanCreate, PlanOut

router = APIRouter(prefix="/ai", tags=["ai"])


class AICommandRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)


class AICommandResponse(BaseModel):
    type: str
    message: str
    plan: PlanOut | None = None
    data: dict[str, Any] | None = None
    tool: str | None = None


def _execute_read(tool: str, args: dict, user: User) -> dict[str, Any]:
    if tool == "list_resources":
        res = resolve_resource(args["kind"])
        ns = args.get("namespace") if res.namespaced else None
        check_namespace_access(user, ns)
        kwargs: dict[str, Any] = {}
        if res.namespaced:
            kwargs["namespace"] = ns or "default"
        if args.get("label_selector"):
            kwargs["label_selector"] = args["label_selector"]
        result = res.get(**kwargs)
        return {"items": [i.to_dict() for i in result.items]}

    if tool == "get_resource":
        res = resolve_resource(args["kind"])
        ns = args.get("namespace") if res.namespaced else None
        check_namespace_access(user, ns)
        obj = (
            res.get(name=args["name"], namespace=ns)
            if res.namespaced
            else res.get(name=args["name"])
        )
        return obj.to_dict()

    if tool == "describe_resource":
        res = resolve_resource(args["kind"])
        ns = args.get("namespace") if res.namespaced else None
        check_namespace_access(user, ns)
        obj = (
            res.get(name=args["name"], namespace=ns)
            if res.namespaced
            else res.get(name=args["name"])
        )
        events: list[dict] = []
        if ns:
            core = get_core_v1()
            ev = core.list_namespaced_event(
                namespace=ns,
                field_selector=f"involvedObject.name={args['name']}",
            )
            events = [e.to_dict() for e in ev.items]
        return {"object": obj.to_dict(), "events": events}

    if tool == "get_logs":
        ns = args.get("namespace", "default")
        check_namespace_access(user, ns)
        core = get_core_v1()
        logs = core.read_namespaced_pod_log(
            name=args["pod"],
            namespace=ns,
            container=args.get("container"),
            tail_lines=args.get("tail_lines", 100),
        )
        return {"logs": wrap_untrusted(redact(logs))}

    if tool == "get_events":
        ns = args.get("namespace", "default")
        check_namespace_access(user, ns)
        core = get_core_v1()
        kwargs: dict[str, Any] = {"namespace": ns}
        if args.get("involved_object"):
            kwargs["field_selector"] = f"involvedObject.name={args['involved_object']}"
        ev = core.list_namespaced_event(**kwargs)
        return {"events": [wrap_untrusted(redact(json.dumps(e.to_dict()))) for e in ev.items]}

    if tool == "explain_cluster_state":
        return {"summary": build_cluster_context(user.namespaces)}

    raise HTTPException(status_code=400, detail=f"Unknown read tool: {tool}")


def _to_plan_payload(tool: str, args: dict) -> PlanCreate:
    if tool == "scale_resource":
        return PlanCreate(
            action="scale",
            kind=args.get("kind", "deployment"),
            namespace=args["namespace"],
            name=args["name"],
            replicas=args["replicas"],
        )
    if tool == "rollout_restart":
        return PlanCreate(
            action="rollout_restart",
            kind="deployment",
            namespace=args["namespace"],
            name=args["deployment"],
        )
    if tool == "delete_resource":
        return PlanCreate(
            action="delete",
            kind=args["kind"],
            namespace=args.get("namespace"),
            name=args["name"],
        )
    if tool == "apply_manifest":
        manifest = args["manifest"]
        meta = manifest.get("metadata") or {}
        return PlanCreate(
            action="apply",
            kind=manifest.get("kind", "Resource"),
            namespace=args.get("namespace") or meta.get("namespace"),
            name=meta.get("name"),
            manifest=manifest,
        )
    if tool == "patch_resource":
        return PlanCreate(
            action="patch",
            kind=args["kind"],
            namespace=args.get("namespace"),
            name=args["name"],
            patch=args["patch"],
        )
    raise HTTPException(status_code=400, detail=f"Unsupported write tool: {tool}")


@router.post("/command", response_model=AICommandResponse)
def ai_command(
    body: AICommandRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AICommandResponse:
    try:
        check_prompt(body.prompt)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    context = build_cluster_context(user.namespaces)
    messages = [
        {"role": "system", "content": f"{SYSTEM_PROMPT}\n\nCluster context:\n{context}"},
        {"role": "user", "content": body.prompt},
    ]

    completion = chat_with_tools(messages, TOOL_SCHEMAS)
    msg = completion.choices[0].message

    if not msg.tool_calls:
        return AICommandResponse(
            type="answer",
            message=(msg.content or "I could not map that to a Kubernetes action."),
        )

    tool_call = msg.tool_calls[0]
    tool_name = tool_call.function.name
    if tool_name not in TOOL_MODELS:
        raise HTTPException(status_code=400, detail=f"Unknown tool: {tool_name}")

    try:
        raw_args = json.loads(tool_call.function.arguments or "{}")
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Invalid tool arguments JSON") from exc

    model_cls, risk_tier = TOOL_MODELS[tool_name]
    try:
        args_obj = model_cls(**raw_args)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Invalid arguments: {exc}") from exc

    args = args_obj.model_dump()

    if risk_tier == "read":
        data = _execute_read(tool_name, args, user)
        return AICommandResponse(
            type="answer",
            message=f"Executed read tool: {tool_name}",
            data=data,
            tool=tool_name,
        )

    plan_payload = _to_plan_payload(tool_name, args)
    plan = create_plan_record(plan_payload, user, db)
    return AICommandResponse(
        type="plan",
        message=f"Plan created: {plan.preview.get('summary', tool_name)}",
        plan=PlanOut.model_validate(plan),
        tool=tool_name,
    )
