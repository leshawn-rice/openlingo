from typing import Literal

from pydantic import Field, ValidationInfo, field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str
    REDIS_URL: str = "redis://localhost:6379/0"
    SECRET_KEY: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=15, ge=1)
    REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=30, ge=1)
    ALLOW_REGISTRATION: bool = True
    BLOCKED_EMAIL_DOMAINS: list[str] = []
    LLM_PROVIDER: Literal["ollama", "openai", "anthropic", "deepseek"] = "ollama"
    OLLAMA_BASE_URL: str = "http://host.docker.internal:11434"
    OLLAMA_MODEL: str = ""
    EXERCISE_GENERATION_TIMEOUT_SECONDS: int = Field(default=600, ge=1)
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = ""
    OPENAI_REASONING_EFFORT: Literal[
        "", "none", "minimal", "low", "medium", "high", "xhigh", "max"
    ] = ""
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = ""
    ANTHROPIC_MAX_TOKENS: int = 8192
    DEEPSEEK_API_KEY: str = ""
    DEEPSEEK_MODEL: str = ""
    TTS_PROVIDER: Literal["local", "openai", "gemini"] = "local"
    TTS_BASE_URL: str = "http://kokoro:8880"
    TTS_VOICE: str = "af_heart"
    OPENAI_TTS_MODEL: str = ""
    OPENAI_TTS_VOICE: Literal["female", "male"] = "female"
    OPENAI_TTS_FEMALE_VOICE: str = "marin"
    OPENAI_TTS_MALE_VOICE: str = "cedar"
    OPENAI_TTS_SPEED: float = 1.0
    GEMINI_API_KEY: str = ""
    GEMINI_TTS_MODEL: str = ""
    GEMINI_TTS_VOICE: Literal["female", "male"] = "female"
    GEMINI_TTS_FEMALE_VOICE: str = "Kore"
    GEMINI_TTS_MALE_VOICE: str = "Puck"
    GEMINI_TTS_TIMEOUT_SECONDS: float = Field(default=50.0, gt=0, allow_inf_nan=False)
    STT_PROVIDER: Literal["local", "openai"] = "local"
    STT_BASE_URL: str = "http://whisper:9000"
    OPENAI_STT_MODEL: str = ""
    RATE_LIMIT_ENABLED: bool = True
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]
    COOKIE_SECURE: bool = False
    LOG_LEVEL: str = "INFO"

    # Default AI usage quotas for new users. A quota value of 0 means unlimited.
    DEFAULT_CONVERSATION_MAX_DURATION: int = 1800
    DEFAULT_CONVERSATION_INACTIVITY_TIMEOUT: int = 180
    DEFAULT_CONVERSATION_WEEKLY_SESSIONS: int = 0
    DEFAULT_CONVERSATION_DAILY_MINUTES: int = 30
    DEFAULT_CONVERSATION_WEEKLY_MINUTES: int = 60
    DEFAULT_MONTHLY_TOKENS_LIMIT: int = 1_000_000

    def require_llm_model(self) -> str:
        model_setting = f"{self.LLM_PROVIDER.upper()}_MODEL"
        model = getattr(self, model_setting).strip()
        if not model:
            raise ValueError(f"LLM_PROVIDER={self.LLM_PROVIDER} requires {model_setting} to be set")
        return model

    # Shared Umami configuration; both values are required to send backend events.
    NEXT_PUBLIC_UMAMI_SCRIPT_URL: str = ""
    NEXT_PUBLIC_UMAMI_WEBSITE_ID: str = ""

    # Email / SMTP
    EMAIL_ENABLED: bool = False
    CONTACT_EMAIL: str = ""
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "noreply@openlingo.info"
    SMTP_TLS: bool = True
    SMTP_SSL: bool = False
    APP_BASE_URL: str = "http://localhost:3000"

    # Listening — path where generated audio files are stored (Docker volume)
    AUDIO_STORAGE_PATH: str = "/data/audio"

    # Multi-language — operator-configured subset of supported target languages.
    AVAILABLE_TARGET_LANGUAGES: list[str] = [
        "cs-CZ",
        "da-DK",
        "de-DE",
        "en-GB",
        "en-US",
        "es-ES",
        "fi-FI",
        "fr-FR",
        "hr-HR",
        "it-IT",
        "ja-JP",
        "ko-KR",
        "nl-NL",
        "pl-PL",
        "pt-BR",
        "pt-PT",
        "ro-RO",
        "ru-RU",
        "sv-SE",
        "zh-CN",
    ]

    @field_validator("OPENAI_TTS_VOICE", mode="before")
    @classmethod
    def validate_openai_tts_voice(cls, value: object, info: ValidationInfo) -> object:
        # Unused legacy OpenAI settings must not prevent local/Gemini startup.
        if info.data.get("TTS_PROVIDER") != "openai" and value not in ("female", "male"):
            return "female"
        return value

    @field_validator(
        "DEFAULT_CONVERSATION_WEEKLY_SESSIONS",
        "DEFAULT_CONVERSATION_DAILY_MINUTES",
        "DEFAULT_CONVERSATION_WEEKLY_MINUTES",
        "DEFAULT_MONTHLY_TOKENS_LIMIT",
    )
    @classmethod
    def validate_unlimited_quota(cls, value: int) -> int:
        if value < 0:
            raise ValueError("Quota defaults must be greater than or equal to 0")
        return value

    @field_validator("DEFAULT_CONVERSATION_MAX_DURATION")
    @classmethod
    def validate_default_max_duration(cls, value: int) -> int:
        if value not in (900, 1800):
            raise ValueError("DEFAULT_CONVERSATION_MAX_DURATION must be 900 or 1800")
        return value

    @field_validator("DEFAULT_CONVERSATION_INACTIVITY_TIMEOUT")
    @classmethod
    def validate_default_inactivity_timeout(cls, value: int) -> int:
        if value not in (60, 180, 300):
            raise ValueError("DEFAULT_CONVERSATION_INACTIVITY_TIMEOUT must be 60, 180, or 300")
        return value

    model_config = {"env_file": ".env"}


settings = Settings()
