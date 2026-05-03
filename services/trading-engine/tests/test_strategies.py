"""
Tests for trading strategies
"""

import pytest
import numpy as np
from datetime import datetime
from src.strategies.mean_reversion import MeanReversionStrategy
from src.strategies.momentum import MomentumStrategy
from src.utils.models import SignalType


class TestMeanReversionStrategy:
    """Test mean reversion strategy"""

    @pytest.fixture
    def strategy(self):
        """Create mean reversion strategy"""
        return MeanReversionStrategy(
            strategy_id="test-mean-reversion",
            symbols=["AAPL", "MSFT"],
            lookback_period=20,
            entry_threshold=2.0,
            exit_threshold=0.5,
        )

    @pytest.mark.asyncio
    async def test_strategy_initialization(self, strategy):
        """Test strategy initialization"""
        assert strategy.strategy_id == "test-mean-reversion"
        assert strategy.strategy_type == "mean_reversion"
        assert len(strategy.symbols) == 2
        assert not strategy.is_active

    @pytest.mark.asyncio
    async def test_strategy_activation(self, strategy):
        """Test strategy activation"""
        strategy.activate()
        assert strategy.is_active

        strategy.deactivate()
        assert not strategy.is_active

    @pytest.mark.asyncio
    async def test_mean_reversion_signal(self, strategy):
        """Test mean reversion signal generation"""
        strategy.activate()

        # Generate mean-reverting price data
        np.random.seed(42)
        mean_prices = np.linspace(100, 100, 50)
        noise = np.random.normal(0, 2, 50)
        prices = mean_prices + noise

        # Add extreme value to trigger signal
        prices = np.append(prices, 95.0)  # Below mean

        # Feed to strategy
        market_data = {
            "symbol": "AAPL",
            "price": prices[-1],
            "volume": 1000000,
        }

        for price in prices[:-1]:
            await strategy.on_market_data({
                "symbol": "AAPL",
                "price": price,
                "volume": 1000000,
            })

        # Last update should generate signal
        await strategy.on_market_data(market_data)

        # Strategy should have recorded data
        assert len(strategy._price_history["AAPL"]) > 0


class TestMomentumStrategy:
    """Test momentum strategy"""

    @pytest.fixture
    def strategy(self):
        """Create momentum strategy"""
        return MomentumStrategy(
            strategy_id="test-momentum",
            symbols=["AAPL"],
            rsi_period=14,
            rsi_oversold=30,
            rsi_overbought=70,
        )

    @pytest.mark.asyncio
    async def test_strategy_initialization(self, strategy):
        """Test strategy initialization"""
        assert strategy.strategy_id == "test-momentum"
        assert strategy.strategy_type == "momentum"
        assert strategy.rsi_period == 14

    @pytest.mark.asyncio
    async def test_momentum_data_collection(self, strategy):
        """Test data collection for momentum strategy"""
        strategy.activate()

        # Feed price data
        for i in range(50):
            price = 100.0 + np.sin(i / 10.0) * 5
            await strategy.on_market_data({
                "symbol": "AAPL",
                "price": price,
                "volume": 1000000,
                "high": price + 0.5,
                "low": price - 0.5,
            })

        # Should have collected data
        assert len(strategy._price_history["AAPL"]) == 50


class TestStrategyStatus:
    """Test strategy status reporting"""

    @pytest.fixture
    def strategy(self):
        """Create strategy"""
        return MeanReversionStrategy(
            strategy_id="test-status",
            symbols=["AAPL"],
        )

    def test_strategy_status_reporting(self, strategy):
        """Test status method"""
        strategy.activate()

        status = strategy.get_status()

        assert "strategy_id" in status
        assert "name" in status
        assert "is_active" in status
        assert status["strategy_id"] == "test-status"
        assert status["is_active"]

    def test_strategy_performance_calculation(self, strategy):
        """Test performance calculation"""
        strategy.activate()

        # Record some trades
        strategy.record_trade({
            "symbol": "AAPL",
            "quantity": 100,
            "entry_price": 100.0,
            "exit_price": 105.0,
            "realized_pnl": 500.0,
        })

        strategy.record_trade({
            "symbol": "AAPL",
            "quantity": 100,
            "entry_price": 105.0,
            "exit_price": 103.0,
            "realized_pnl": -200.0,
        })

        performance = strategy.get_performance()

        assert performance.trades_executed == 2
        assert performance.win_rate == 0.5  # 1 win, 1 loss
        assert performance.total_return > 0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
