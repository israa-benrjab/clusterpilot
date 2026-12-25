from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    kubeconfig_path: str | None = None
    log_level: str = "INFO"

    database_url: str = "postgresql+psycopg://clusterpilot:clusterpilot@localhost:5432/clusterpilot"
    jwt_secret: str = "change-me-in-production-please-32bytes"
    jwt_access_expire_minutes: int = 15
    jwt_refresh_expire_days: int = 7
    admin_username: str = "admin"
    admin_password: str = "admin"

    llm_provider: str = "groq"
    groq_api_key: str | None = None
    groq_model: str = "openai/gpt-oss-120b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    llm_temperature: float = 0.0
    llm_max_tokens: int = 1024


settings = Settings()
