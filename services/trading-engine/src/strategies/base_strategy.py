"""
Base Strategy Class
Abstract base for all trading strategies
"""

from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from typing import Dict, Optional, List
import numpy as np
from src.utils.models import Signal, SignalType, Position, PerformanceMetrics
from src.utils.logger import get_logger

logger = get_logger(__name__)


class BaseStrategy(ABC):
    """Abstract base class for trading strategies"""

    def __init__(
        self,
        strategy_id: str,
        strategy_type: str,
        symbols: List[str],
        **kwargs
    ):
        """
        Initialize strategy

        Args:
            strategy_id: Unique strategy identifier
            strategy_type: Type of strategy
            symbols: List of symbols to trade
            **kwargs: Additional strategy parameters
        """
        self.strategy_id = strategy_id
        self.strategy_type = strategy_type
        self.symbols = symbols
        self.parameters = kwargs

        self._is_active = False
        self._positions: Dict[str, Dict] = {}
        self._signals_generated = 0
        self._trades_executed = 0
        self._trade_history: List[Dict] = []
        self._pnl_history: List[float] = []
        self._created_at = datetime.utcnow()

    @property
    def name(self) -> str:
        """Strategy name"""
        return f"{self.strategy_id} ({self.strategy_type})"

    @property
    def version(self) -> str:
        """Strategy version"""
        return getattr(self, '_version', '1.0')

    @property
    def is_active(self) -> bool:
        """Is strategy currently active"""
        return self._is_active

    @property
    def positions(self) -> Dict[str, Dict]:
        """Current positions"""
        return self._positions.copy()

    @property
    def signals_generated(self) -> int:
        """Total signals generated"""
        return self._signals_generated

    @property
    def trades_executed(self) -> int:
        """Total trades executed"""
        return self._trades_executed

    def activate(self) -> None:
        """Activate strategy"""
        self._is_active = True
        logger.info(f"Strategy {self.name} activated")

    def deactivate(self) -> None:
        """Deactivate strategy"""
        self._is_active = False
        logger.info(f"Strategy {self.name} deactivated")

    @abstractmethod
    async def on_market_data(self, market_data: Dict) -> None:
        """
        Handle incoming market data

        Args:
            market_data: Market data point
        """
        pass

    @abstractmethod
    async def calculate_signal(self, symbol: str, data: Dict) -> Optional[Signal]:
        """
        Calculate trading signal

        Args:
            symbol: Asset symbol
            data: Current market data

        Returns:
            Signal object or None
        """
        pass

    async def place_order(self, signal: Signal) -> Dict:
        """
        Place order based on signal

        Args:
            signal: Trading signal

        Returns:
            Order details
        """
        self._signals_generated += 1

        order = {
            "order_id": f"ORD-{self.strategy_id}-{self._trades_executed}",
            "strategy_id": self.strategy_id,
            "symbol": signal.symbol,
            "quantity": signal.quantity,
            "price": signal.price,
            "signal_type": signal.signal_type,
            "timestamp": signal.timestamp,
            "confidence": signal.confidence,
        }

        logger.info(f"Strategy {self.name} placing order: {order}")
        self._trades_executed += 1

        return order

    def update_position(
        self,
        symbol: str,
        quantity: float,
        entry_price: float,
        current_price: float,
    ) -> None:
        """
        Update position tracking

        Args:
            symbol: Asset symbol
            quantity: Position quantity
            entry_price: Entry price
            current_price: Current market price
        """
        if quantity == 0:
            if symbol in self._positions:
                del self._positions[symbol]
        else:
            self._positions[symbol] = {
                "quantity": quantity,
                "entry_price": entry_price,
                "current_price": current_price,
                "unrealized_pnl": (current_price - entry_price) * quantity,
                "unrealized_pnl_pct": ((current_price - entry_price) / entry_price * 100)
                if entry_price > 0
                else 0,
            }

    def record_trade(self, trade_data: Dict) -> None:
        """
        Record completed trade

        Args:
            trade_data: Trade details
        """
        self._trade_history.append({
            **trade_data,
            "timestamp": datetime.utcnow(),
        })

        # Record PnL
        if "realized_pnl" in trade_data:
            self._pnl_history.append(trade_data["realized_pnl"])

    def get_performance(self) -> PerformanceMetrics:
        """
        Calculate strategy performance metrics

        Returns:
            Performance metrics
        """
        total_trades = len(self._trade_history)
        winning_trades = sum(
            1 for t in self._trade_history
            if t.get("realized_pnl", 0) > 0
        )
        total_pnl = sum(self._pnl_history)

        # Win rate
        win_rate = (winning_trades / total_trades) if total_trades > 0 else 0

        # Sharpe ratio calculation
        if len(self._pnl_history) > 1:
            pnl_array = np.array(self._pnl_history)
            returns = pnl_array / np.abs(pnl_array).mean() if pnl_array.mean() != 0 else pnl_array
            daily_return = np.mean(returns)
            daily_std = np.std(returns)

            # Annualized Sharpe (252 trading days)
            sharpe_ratio = (daily_return / daily_std * np.sqrt(252)) if daily_std > 0 else 0
        else:
            sharpe_ratio = 0

        # Max drawdown calculation
        max_drawdown = self._calculate_max_drawdown()

        # Total return
        total_return = (total_pnl / 1000000) * 100 if total_pnl != 0 else 0  # Assuming 1M base

        return PerformanceMetrics(
            strategy_id=self.strategy_id,
            total_return=total_return,
            annual_return=total_return * (252 / max(1, (datetime.utcnow() - self._created_at).days)),
            sharpe_ratio=sharpe_ratio,
            max_drawdown=max_drawdown,
            win_rate=win_rate,
            trades_executed=self._trades_executed,
            signals_generated=self._signals_generated,
            current_positions=len(self._positions),
            total_positions_closed=total_trades,
            timestamp=datetime.utcnow(),
        )

    def _calculate_max_drawdown(self) -> float:
        """
        Calculate maximum drawdown

        Returns:
            Max drawdown as percentage
        """
        if not self._pnl_history:
            return 0

        cumulative_pnl = np.cumsum(self._pnl_history)
        running_max = np.maximum.accumulate(cumulative_pnl)
        drawdown = (cumulative_pnl - running_max) / np.abs(running_max).max()

        return float(np.min(drawdown) * 100) if len(drawdown) > 0 else 0

    def get_status(self) -> Dict:
        """
        Get strategy status

        Returns:
            Status dictionary
        """
        return {
            "strategy_id": self.strategy_id,
            "name": self.name,
            "type": self.strategy_type,
            "is_active": self._is_active,
            "symbols": self.symbols,
            "current_positions": len(self._positions),
            "signals_generated": self._signals_generated,
            "trades_executed": self._trades_executed,
            "total_pnl": sum(self._pnl_history),
            "created_at": self._created_at.isoformat(),
        }
