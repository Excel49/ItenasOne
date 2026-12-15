from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path


class Settings(BaseSettings):
    model_config = SettingsConfigDict(case_sensitive=True)

    PORT: int = 8002
    DB_HOST: str = "postgres"
    DB_PORT: int = 5432
    DB_NAME: str = "itenas_one"
    DB_USER: str = "lost_found_app"
    DB_PASSWORD: str
    DB_SCHEMA: str = "lost_found_schema"
    INTERNAL_SERVICE_KEY: str
    DIRECTORY_NOTIFICATION_SERVICE_URL: str = "http://directory-notification:3002"
    AUTH_SERVICE_URL: str = "http://auth-user:3001"
    UPLOADS_PATH: Path = Path("./uploads")


settings = Settings()
if settings.DB_SCHEMA != "lost_found_schema":
    raise RuntimeError("Lost & Found service DB_SCHEMA must be lost_found_schema")
