"""
Pydantic models for data validation and serialization
"""

from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, Dict, List, Any
from enum import Enum


class SignalType(str, Enum):
    """Signal direction enumeration"""
    BUY = "BUY"
    SELL = "SELL"
    EXIT = "EXIT"
    HOLD = "HOLD"


class OrderStatus(str, Enum):
    """Order status enumeration"""
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    FILLED = "FILLED"
    PARTIAL = "PARTIAL"
    REJECTED = "REJECTED"
    CANCELLED = "CANCELLED"


class OrderType(str, Enum):
    """Order type enumeration"""
    MARKET = "MARKET"
    LIMIT = "LIMIT"
    STOP = "STOP"
    STOP_LIMIT = "STOP_LIMIT"


class Signal(BaseModel):
    """Trading signal from strategy"""
    strategy_id: str
    symbol: str
    signal_type: SignalType
    price: float
    quantity: float
    confidence: float = Field(ge=0.0, le=1.0)
    timestamp: datetime
    metadata: Dict[str, Any] = {}

    class Config:
        json_schema_extra = {
            "example": {
                "strategy_id": "mean-reversion-001",
                "symbol": "AAPL",
                "signal_type": "BUY",
                "price": 150.25,
                "quantity": 100,
                "confidence": 0.85,
                "timestamp": "2026-04-09T14:30:00Z",
                "metadata": {"z_score": 2.5}
            }
        }


class TradeOrder(BaseModel):
    """Trade order to send to OMS"""
    order_id: str
    strategy_id: str
    symbol: str
    quantity: float
    price: float
    order_type: OrderType = OrderType.MARKET
    status: OrderStatus = OrderStatus.PENDING
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    timestamp: datetime
    filled_quantity: float = 0.0
    average_fill_price: float = 0.0

    class Config:
        json_schema_extra = {
            "example": {
                "order_id": "ORD-2026-04-09-001",
                "strategy_id": "mean-reversion-001",
                "symbol": "AAPL",
                "quantity": 100,
                "price": 150.25,
                "order_type": "MARKET",
                "status": "PENDING",
                "stop_loss": 142.74,
                "take_profit": 157.76,
                "timestamp": "2026-04-09T14:30:00Z"
            }
        }


class Position(BaseModel):
    """Open position tracking"""
    strategy_id: str
    symbol: str
    quantity: float
    entry_price: float
    current_price: float
    entry_timestamp: datetime
    unrealized_pnl: float
    unrealized_pnl_pct: float
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None

    class Config:
        json_schema_extra = {
            "example": {
                "strategy_id": "mean-reversion-001",
                "symbol": "AAPL",
                "quantity": 100,
                "entry_price": 150.25,
                "current_price": 152.50,
                "entry_timestamp": "2026-04-09T14:30:00Z",
                "unrealized_pnl": 225.0,
                "unrealized_pnl_pct": 1.5,
                "stop_loss": 142.74,
                "take_profit": 157.76
            }
        }


class MarketData(BaseModel):
    """Market data point"""
    symbol: str
    timestamp: datetime
    price: float
    volume: float
    high: float
    low: float
    open: float
    close: float
    vwap: Optional[float] = None

    class Config:
        json_schema_extra = {
            "example": {
                "symbol": "AAPL",
                "timestamp": "2026-04-09T14:30:00Z",
                "price": 150.25,
                "volume": 50000000,
                "high": 151.50,
                "low": 149.75,
                "open": 149.50,
                "close": 150.25,
                "vwap": 150.10
            }
        }


class StrategyConfig(BaseModel):
    """Strategy configuration and parameters"""
    strategy_id: str
    strategy_type: str  # mean_reversion, momentum, arbitrage
    symbols: List[str]
    enabled: bool = True
    parameters: Dict[str, Any] = {}
    risk_params: Dict[str, Any] = {}
    created_at: datetime
    updated_at: datetime

    class Config:
        json_schema_extra = {
            "example": {
                "strategy_id": "mean-reversion-001",
                "strategy_type": "mean_reversion",
                "symbols": ["AAPL", "MSFT", "GOOGL"],
                "enabled": True,
                "parameters": {
                    "lookback_period": 20,
                    "entry_threshold": 2.0,
                    "exit_threshold": 0.5
                },
                "risk_params": {
                    "max_position_size": 50000,
                    "stop_loss_pct": 5.0
                },
                "created_at": "2026-04-09T14:00:00Z",
                "updated_at": "2026-04-09T14:00:00Z"
            }
        }


class PerformanceMetrics(BaseModel):
    """Strategy performance metrics"""
    strategy_id: str
    total_return: float
    annual_return: float
    sharpe_ratio: float
    max_drawdown: float
    win_rate: float
    trades_executed: int
    signals_generated: int
    current_positions: int
    total_positions_closed: int
    timestamp: datetime

    class Config:
        json_schema_extra = {
            "example": {
                "strategy_id": "mean-reversion-001",
                "total_return": 15.5,
                "annual_return": 18.2,
                "sharpe_ratio": 1.8,
                "max_drawdown": 8.5,
                "win_rate": 0.58,
                "trades_executed": 156,
                "signals_generated": 256,
                "current_positions": 5,
                "total_positions_closed": 151,
                "timestamp": "2026-04-09T14:30:00Z"
            }
        }


class HealthStatus(BaseModel):
    """Application health status"""
    status: str  # healthy, degraded, unhealthy
    timestamp: datetime
    kafka_connected: bool
    redis_connected: bool
    oms_reachable: bool
    message: str = ""
