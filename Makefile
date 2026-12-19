.RECIPEPREFIX = >
.PHONY: cluster cluster-down dev test demo lint

cluster:
> kind create cluster --config deploy/kind/cluster.yaml
> kubectl create namespace demo --dry-run=client -o yaml | kubectl apply -f -
> until kubectl get serviceaccount default -n demo >/dev/null 2>&1; do sleep 1; done
> kubectl apply -f deploy/kind/demo-workloads.yaml

cluster-down:
> kind delete cluster --name clusterpilot

dev:
> cd backend && uv run uvicorn app.main:app --reload --port 8000

test:
> cd backend && uv run pytest -q

lint:
> cd backend && uv run ruff check .

demo:
> kubectl apply -f deploy/kind/demo-workloads.yaml
