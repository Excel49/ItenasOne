from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(case_sensitive=True)

    PORT: int = 8001
    DB_HOST: str = "postgres"
    DB_PORT: int = 5432
    DB_NAME: str = "itenas_one"
    DB_USER: str = "complaint_app"
    DB_PASSWORD: str
    DB_SCHEMA: str = "complaint_schema"
    INTERNAL_SERVICE_KEY: str
    DIRECTORY_NOTIFICATION_SERVICE_URL: str = "http://directory-notification:3002"


settings = Settings()
if settings.DB_SCHEMA != "complaint_schema":
    raise RuntimeError("Complaint service DB_SCHEMA must be complaint_schema")
