"""Pydantic models for backtesting engine."""
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Dict, List, Any, Optional
from enum import Enum


class OrderType(str, Enum):
    """Order types."""

    MARKET = "market"
    LIMIT = "limit"


class OrderSide(str, Enum):
    """Order side (direction)."""

    BUY = "buy"
    SELL = "sell"


class BacktestRequest(BaseModel):
    """Request model for running a backtest."""

    strategy_name: str = Field(..., description="Name of the strategy to backtest")
    symbol: str = Field(..., description="Trading symbol (e.g., AAPL)")
    start_date: str = Field(..., description="Start date (YYYY-MM-DD)")
    end_date: str = Field(..., description="End date (YYYY-MM-DD)")
    initial_capital: float = Field(
        default=100000.0, ge=1000, description="Initial capital in USD"
    )
    params: Dict[str, Any] = Field(
        default_factory=dict, description="Strategy parameters"
    )


class TradeRecord(BaseModel):
    """Record of a single trade."""

    entry_date: datetime
    entry_price: float
    exit_date: Optional[datetime] = None
    exit_price: Optional[float] = None
    side: OrderSide
    quantity: int
    entry_commission: float = 0.0
    exit_commission: float = 0.0
    pnl: float = 0.0
    pnl_percent: float = 0.0
    holding_period_days: Optional[int] = None


class EquityPoint(BaseModel):
    """Single point on the equity curve."""

    date: datetime
    equity: float
    cash: float
    positions_value: float


class BacktestResult(BaseModel):
    """Complete backtest results."""

    id: str
    strategy_name: str
    symbol: str
    start_date: str
    end_date: str
    initial_capital: float
    final_equity: float
    total_return: float
    total_return_percent: float
    cagr: float
    annualized_volatility: float
    sharpe_ratio: float
    sortino_ratio: float
    max_drawdown: float
    max_drawdown_duration_days: int
    calmar_ratio: float
    win_rate: float
    profit_factor: float
    avg_win_loss_ratio: float
    num_trades: int
    num_winning_trades: int
    num_losing_trades: int
    avg_holding_period_days: float
    total_commissions: float
    var_95: float  # Value at Risk (95%)
    cvar_95: float  # Conditional VaR (95%)
    best_trade: float
    worst_trade: float
    best_day: float
    worst_day: float
    equity_curve: List[EquityPoint]
    trades: List[TradeRecord]
    created_at: datetime
    execution_time_seconds: float


class BacktestListResponse(BaseModel):
    """Response for listing backtests."""

    backtests: List[Dict[str, Any]]
    total: int
