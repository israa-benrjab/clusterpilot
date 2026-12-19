from functools import lru_cache

from kubernetes import client, config
from kubernetes.dynamic import DynamicClient

from app.core.config import settings


@lru_cache(maxsize=1)
def get_api_client() -> client.ApiClient:
    if settings.kubeconfig_path:
        config.load_kube_config(config_file=settings.kubeconfig_path)
    else:
        config.load_kube_config()
    return client.ApiClient()


@lru_cache(maxsize=1)
def get_dynamic_client() -> DynamicClient:
    return DynamicClient(get_api_client())


def get_core_v1() -> client.CoreV1Api:
    return client.CoreV1Api(get_api_client())
