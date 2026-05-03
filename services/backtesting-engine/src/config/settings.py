"""Settings and configuration for backtesting engine."""
from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    """Application settings."""

    # API Configuration
    app_name: str = "Backtesting Engine"
    app_version: str = "1.0.0"
    app_port: int = 8003
    app_host: str = "0.0.0.0"
    debug: bool = False

    # Redis Configuration
    redis_url: str = "redis://localhost:6379/0"
    redis_enabled: bool = True

    # Data Configuration
    data_cache_size: int = 100  # Number of datasets to cache
    data_years: int = 5  # Years of historical data to generate

    # Backtesting Configuration
    min_date: Optional[str] = None
    max_date: Optional[str] = None
    default_initial_capital: float = 100000.0

    # Performance Configuration
    thread_pool_size: int = 4

    # Logging
    log_level: str = "INFO"

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()
