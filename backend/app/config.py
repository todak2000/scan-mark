from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    firebase_project_id: str = "micro-blog"
    firestore_database: str = "scanmark-db"
    google_application_credentials: str | None = None
    cors_origins: str = "http://localhost:3000"
    admin_emails: str = "todak2000@gmail.com,estherolagunju2000@gmail.com"
    admin_password: str = ""
    admin_scan_override_enabled: bool = False

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def admin_emails_list(self) -> list[str]:
        return [email.strip() for email in self.admin_emails.split(",") if email.strip()]


settings = Settings()
