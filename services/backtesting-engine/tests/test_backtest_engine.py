"""Tests for backtesting engine."""
import pytest
from datetime import datetime
from src.engine.backtest_engine import BacktestEngine, Position


class TestPosition:
    """Test Position class."""

    def test_position_initialization(self):
        """Test creating a position."""
        position = Position(
            symbol="AAPL",
            side="buy",
            quantity=100,
            entry_price=150.0,
            entry_date=datetime(2024, 1, 1),
            entry_commission=15.0,
        )

        assert position.symbol == "AAPL"
        assert position.quantity == 100
        assert position.entry_price == 150.0

    def test_position_value(self):
        """Test position value calculation."""
        position = Position(
            symbol="AAPL",
            side="buy",
            quantity=100,
            entry_price=150.0,
            entry_date=datetime(2024, 1, 1),
        )

        position.current_price = 160.0
        value = position.get_current_value()

        assert value == 16000.0

    def test_unrealized_pnl_long(self):
        """Test unrealized PnL for long position."""
        position = Position(
            symbol="AAPL",
            side="buy",
            quantity=100,
            entry_price=150.0,
            entry_date=datetime(2024, 1, 1),
        )

        position.current_price = 160.0
        pnl = position.get_unrealized_pnl()

        assert pnl == 1000.0  # 100 * (160 - 150)


class TestBacktestEngine:
    """Test BacktestEngine class."""

    def test_engine_initialization(self):
        """Test engine initialization."""
        engine = BacktestEngine()

        assert engine.data_provider is not None
        assert engine.market_simulator is not None

    def test_simple_backtest(self):
        """Test running a simple backtest."""

        def simple_strategy(date, ohlcv, positions, cash, portfolio_value, params):
            """Simple buy and hold strategy."""
            if len(positions) == 0 and cash > 0:
                # Buy at market open
                return {"action": "buy", "quantity": int(cash / (ohlcv["open"] * 1.05))}
            else:
                return {"action": "hold"}

        engine = BacktestEngine()

        results = engine.run_backtest(
            strategy=simple_strategy,
            symbol="AAPL",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        # Verify results structure
        assert "equity_curve" in results
        assert "trades" in results
        assert "total_return" in results
        assert "sharpe_ratio" in results
        assert "execution_time_seconds" in results

        # Verify metrics are reasonable
        assert isinstance(results["total_return"], float)
        assert isinstance(results["cagr"], float)
        assert isinstance(results["sharpe_ratio"], float)
        assert isinstance(results["max_drawdown"], float)
        assert results["execution_time_seconds"] > 0

    def test_backtest_with_multiple_trades(self):
        """Test backtest with multiple buy/sell trades."""

        def swing_strategy(date, ohlcv, positions, cash, portfolio_value, params):
            """Simple swing trading strategy."""
            # Just alternate between buying and selling
            if len(positions) == 0:
                return {"action": "buy", "quantity": 100}
            else:
                return {"action": "sell", "quantity": positions[0].quantity}

        engine = BacktestEngine()

        results = engine.run_backtest(
            strategy=swing_strategy,
            symbol="SPY",
            start_date="2024-01-01",
            end_date="2024-06-30",
            initial_capital=100000.0,
        )

        # Should have trades
        assert results["num_trades"] > 0

    def test_backtest_bad_date_range(self):
        """Test backtest with invalid date range."""
        engine = BacktestEngine()

        with pytest.raises(ValueError):
            engine.run_backtest(
                strategy=lambda **kwargs: {"action": "hold"},
                symbol="AAPL",
                start_date="2024-12-31",
                end_date="2024-01-01",  # End before start
                initial_capital=100000.0,
            )

    def test_backtest_execution_time(self):
        """Test that backtest completes in reasonable time."""
        engine = BacktestEngine()

        def hold_strategy(date, ohlcv, positions, cash, portfolio_value, params):
            return {"action": "hold"}

        results = engine.run_backtest(
            strategy=hold_strategy,
            symbol="AAPL",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        # Should complete in under 5 seconds for 1 year daily backtest
        assert results["execution_time_seconds"] < 5.0

    def test_different_symbols_different_results(self):
        """Test that different symbols produce different results."""
        engine = BacktestEngine()

        def buy_and_hold(date, ohlcv, positions, cash, portfolio_value, params):
            if len(positions) == 0 and cash > 0:
                return {"action": "buy", "quantity": int(cash / (ohlcv["open"] * 1.05))}
            return {"action": "hold"}

        results_aapl = engine.run_backtest(
            strategy=buy_and_hold,
            symbol="AAPL",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        results_tsla = engine.run_backtest(
            strategy=buy_and_hold,
            symbol="TSLA",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        # Results should be different
        assert (
            results_aapl["total_return"] != results_tsla["total_return"]
        )  # Different price movements
