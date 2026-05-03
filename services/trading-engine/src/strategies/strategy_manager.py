"""
Strategy Manager
Manages multiple running strategies, routes market data, tracks performance
"""

from typing import Dict, List, Optional
import asyncio
from datetime import datetime
from src.strategies.base_strategy import BaseStrategy
from src.utils.logger import get_logger
from src.utils.models import Signal, PerformanceMetrics

logger = get_logger(__name__)


class StrategyManager:
    """Manages multiple trading strategies"""

    def __init__(self):
        """Initialize strategy manager"""
        self.strategies: Dict[str, BaseStrategy] = {}
        self._lock = asyncio.Lock()

    async def deploy_strategy(self, strategy: BaseStrategy) -> bool:
        """
        Deploy and activate a strategy

        Args:
            strategy: BaseStrategy instance

        Returns:
            Success flag
        """
        async with self._lock:
            if strategy.strategy_id in self.strategies:
                logger.warning(
                    f"Strategy {strategy.strategy_id} already deployed, skipping"
                )
                return False

            self.strategies[strategy.strategy_id] = strategy
            strategy.activate()

            logger.info(
                f"Strategy {strategy.name} deployed "
                f"with symbols: {', '.join(strategy.symbols)}"
            )

            return True

    async def stop_strategy(self, strategy_id: str) -> bool:
        """
        Stop and remove a strategy

        Args:
            strategy_id: Strategy identifier

        Returns:
            Success flag
        """
        async with self._lock:
            if strategy_id not in self.strategies:
                logger.warning(f"Strategy {strategy_id} not found")
                return False

            strategy = self.strategies[strategy_id]
            strategy.deactivate()

            del self.strategies[strategy_id]

            logger.info(f"Strategy {strategy.name} stopped")

            return True

    async def route_market_data(self, market_data: Dict) -> List[Signal]:
        """
        Route market data to active strategies and collect signals

        Args:
            market_data: Market data point

        Returns:
            List of generated signals
        """
        signals = []

        for strategy_id, strategy in self.strategies.items():
            if not strategy.is_active:
                continue

            try:
                # Send market data to strategy
                await strategy.on_market_data(market_data)
            except Exception as e:
                logger.error(
                    f"Error routing market data to {strategy.name}: {e}",
                    exc_info=True
                )

        return signals

    async def get_active_strategies(self) -> List[Dict]:
        """
        Get list of active strategies

        Returns:
            List of strategy information
        """
        strategies_list = []

        for strategy in self.strategies.values():
            if strategy.is_active:
                strategies_list.append({
                    "strategy_id": strategy.strategy_id,
                    "name": strategy.name,
                    "type": strategy.strategy_type,
                    "symbols": strategy.symbols,
                    "positions": len(strategy.positions),
                    "signals_generated": strategy.signals_generated,
                    "trades_executed": strategy.trades_executed,
                })

        return strategies_list

    async def get_strategy_status(self, strategy_id: str) -> Optional[Dict]:
        """
        Get detailed status of a strategy

        Args:
            strategy_id: Strategy identifier

        Returns:
            Strategy status or None
        """
        if strategy_id not in self.strategies:
            return None

        strategy = self.strategies[strategy_id]
        return strategy.get_status()

    async def get_all_strategies_status(self) -> Dict[str, Dict]:
        """
        Get status of all strategies

        Returns:
            Dictionary of strategy statuses
        """
        statuses = {}

        for strategy_id, strategy in self.strategies.items():
            statuses[strategy_id] = strategy.get_status()

        return statuses

    async def get_strategy_performance(self, strategy_id: str) -> Optional[PerformanceMetrics]:
        """
        Get performance metrics for a strategy

        Args:
            strategy_id: Strategy identifier

        Returns:
            Performance metrics or None
        """
        if strategy_id not in self.strategies:
            return None

        strategy = self.strategies[strategy_id]
        return strategy.get_performance()

    async def get_all_performance(self) -> Dict[str, PerformanceMetrics]:
        """
        Get performance metrics for all strategies

        Returns:
            Dictionary of performance metrics
        """
        performance = {}

        for strategy_id, strategy in self.strategies.items():
            performance[strategy_id] = strategy.get_performance()

        return performance

    def get_symbol_strategies(self, symbol: str) -> List[str]:
        """
        Get all strategies trading a symbol

        Args:
            symbol: Asset symbol

        Returns:
            List of strategy IDs
        """
        strategies = []

        for strategy_id, strategy in self.strategies.items():
            if symbol in strategy.symbols and strategy.is_active:
                strategies.append(strategy_id)

        return strategies

    async def get_aggregate_stats(self) -> Dict:
        """
        Get aggregate statistics across all strategies

        Returns:
            Aggregated statistics
        """
        total_strategies = len(self.strategies)
        active_strategies = sum(1 for s in self.strategies.values() if s.is_active)
        total_positions = sum(
            len(s.positions) for s in self.strategies.values()
        )
        total_signals = sum(s.signals_generated for s in self.strategies.values())
        total_trades = sum(s.trades_executed for s in self.strategies.values())
        total_pnl = sum(sum(s._pnl_history) for s in self.strategies.values())

        return {
            "total_strategies": total_strategies,
            "active_strategies": active_strategies,
            "total_positions": total_positions,
            "total_signals_generated": total_signals,
            "total_trades_executed": total_trades,
            "total_pnl": total_pnl,
            "timestamp": datetime.utcnow().isoformat(),
        }
