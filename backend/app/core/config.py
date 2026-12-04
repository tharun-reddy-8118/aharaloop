import os

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "AharaLoop"
    APP_ENV: str = "development"
    DEBUG: bool = False

    DATABASE_URL: str
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    EMAIL_ACTIVATION_EXPIRE_MINUTES: int = 30

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 465
    SMTP_EMAIL: str | None = None
    SMTP_APP_PASSWORD: str | None = None
    APP_PUBLIC_URL: str | None = None

    CLOUDINARY_CLOUD_NAME: str | None = None
    CLOUDINARY_API_KEY: str | None = None
    CLOUDINARY_API_SECRET: str | None = None
    CLOUDINARY_UPLOAD_PRESET: str | None = None

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value[len("postgres://") :]
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    @property
    def is_serverless(self) -> bool:
        return bool(os.environ.get("VERCEL"))

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_EMAIL and self.SMTP_APP_PASSWORD)

    @property
    def cloudinary_configured(self) -> bool:
        if not self.CLOUDINARY_CLOUD_NAME:
            return False
        has_signed = bool(self.CLOUDINARY_API_KEY and self.CLOUDINARY_API_SECRET)
        has_unsigned = bool(self.CLOUDINARY_UPLOAD_PRESET)
        return has_signed or has_unsigned


settings = Settings()
