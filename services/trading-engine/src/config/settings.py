"""
Settings and Configuration Management
Uses Pydantic for runtime validation
"""

from pydantic_settings import BaseSettings
from typing import Optional


class KafkaSettings(BaseSettings):
    """Kafka configuration"""
    bootstrap_servers: list[str] = ["kafka:9092"]
    market_data_topic: str = "market-data"
    trades_topic: str = "trades"
    group_id: str = "trading-engine"


class RedisSettings(BaseSettings):
    """Redis configuration"""
    host: str = "redis"
    port: int = 6379
    db: int = 0
    password: Optional[str] = None
    max_connections: int = 10


class OMSSettings(BaseSettings):
    """Order Management System configuration"""
    url: str = "http://order-management:3001"
    timeout: float = 30.0
    retry_attempts: int = 3


class RiskSettings(BaseSettings):
    """Risk management configuration"""
    max_position_size: float = 100000.0  # Max dollars per position
    max_gross_exposure: float = 500000.0  # Max total gross exposure
    max_net_exposure: float = 300000.0  # Max net exposure
    max_drawdown_pct: float = 20.0  # Circuit breaker at 20% drawdown
    stop_loss_pct: float = 5.0  # Default stop loss percentage
    position_sizing_method: str = "kelly"  # kelly or fixed_fractional
    kelly_fraction: float = 0.25  # Kelly criterion fraction
    fixed_fractional_pct: float = 2.0  # Risk 2% per trade


class StrategySettings(BaseSettings):
    """Strategy execution configuration"""
    min_capital: float = 10000.0
    max_positions: int = 50
    rebalance_interval_seconds: int = 300
    performance_lookback_days: int = 30


class Settings(BaseSettings):
    """Main application settings"""
    app_name: str = "Trading Engine"
    debug: bool = False
    log_level: str = "INFO"

    kafka: KafkaSettings = KafkaSettings()
    redis: RedisSettings = RedisSettings()
    oms: OMSSettings = OMSSettings()
    risk: RiskSettings = RiskSettings()
    strategy: StrategySettings = StrategySettings()

    class Config:
        env_file = ".env"
        case_sensitive = False


# Global settings instance
settings = Settings()
