from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    kubeconfig_path: str | None = None
    log_level: str = "INFO"

    database_url: str = "postgresql+psycopg://clusterpilot:clusterpilot@localhost:5432/clusterpilot"
    jwt_secret: str = "change-me-in-production"
    jwt_access_expire_minutes: int = 15
    jwt_refresh_expire_days: int = 7
    admin_username: str = "admin"
    admin_password: str = "admin"


settings = Settings()
