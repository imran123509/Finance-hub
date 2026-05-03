"""Configuration settings for Market Data Service using Pydantic."""

from typing import List
from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Service configuration
    service_name: str = Field(default="market-data-service", description="Service name")
    service_version: str = Field(default="1.0.0", description="Service version")
    environment: str = Field(default="development", description="Environment (development/staging/production)")
    log_level: str = Field(default="INFO", description="Logging level")

    # API configuration
    api_host: str = Field(default="0.0.0.0", description="API host")
    api_port: int = Field(default=8000, description="API port")
    api_workers: int = Field(default=4, description="Number of API workers")
    reload: bool = Field(default=False, description="Auto-reload on code changes")

    # Kafka configuration
    kafka_brokers: List[str] = Field(
        default=["localhost:9092"],
        description="Kafka broker addresses"
    )
    kafka_topic: str = Field(default="market-data", description="Kafka topic for market data")
    kafka_producer_timeout: int = Field(default=10, description="Kafka producer timeout in seconds")
    kafka_batch_size: int = Field(default=16384, description="Kafka batch size in bytes")

    # Redis configuration
    redis_url: str = Field(default="redis://localhost:6379/0", description="Redis connection URL")
    redis_max_connections: int = Field(default=10, description="Redis max connection pool size")
    redis_socket_keepalive: bool = Field(default=True, description="Redis socket keepalive")

    # Market data configuration
    mode: str = Field(default="mock", description="Data source mode: mock, live, or alphavantage")
    streaming_interval: float = Field(default=1.0, description="Data streaming interval in seconds")
    historical_days: int = Field(default=252, description="Number of historical trading days to keep")

    # Alpha Vantage configuration (for live API)
    alpha_vantage_api_key: str = Field(default="", description="Alpha Vantage API key")
    alpha_vantage_rate_limit: int = Field(default=5, description="Alpha Vantage requests per minute")

    # Mock data configuration
    mock_symbols: List[str] = Field(
        default=["AAPL", "GOOGL", "MSFT", "AMZN", "TSLA", "META", "NVDA", "JPM"],
        description="Symbols to stream mock data for"
    )
    mock_initial_prices: dict = Field(
        default={
            "AAPL": 175.0,
            "GOOGL": 140.0,
            "MSFT": 380.0,
            "AMZN": 170.0,
            "TSLA": 242.0,
            "META": 475.0,
            "NVDA": 875.0,
            "JPM": 195.0,
        },
        description="Initial prices for mock data generation"
    )
    mock_volatility: dict = Field(
        default={
            "AAPL": 0.25,
            "GOOGL": 0.28,
            "MSFT": 0.24,
            "AMZN": 0.32,
            "TSLA": 0.45,
            "META": 0.35,
            "NVDA": 0.42,
            "JPM": 0.22,
        },
        description="Annualized volatility for each symbol"
    )
    mock_drift: dict = Field(
        default={
            "AAPL": 0.0001,
            "GOOGL": 0.00015,
            "MSFT": 0.00008,
            "AMZN": 0.00012,
            "TSLA": 0.00005,
            "META": 0.00010,
            "NVDA": 0.00020,
            "JPM": 0.00007,
        },
        description="Daily drift for each symbol"
    )

    # Trading hours configuration
    market_open_hour: int = Field(default=9, description="Market open hour (24-hour format)")
    market_open_minute: int = Field(default=30, description="Market open minute")
    market_close_hour: int = Field(default=16, description="Market close hour (24-hour format)")
    market_close_minute: int = Field(default=0, description="Market close minute")

    class Config:
        """Pydantic config."""
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False

    def get_kafka_brokers_list(self) -> List[str]:
        """Get Kafka brokers as a list."""
        if isinstance(self.kafka_brokers, list):
            return self.kafka_brokers
        return [b.strip() for b in self.kafka_brokers.split(",")]
