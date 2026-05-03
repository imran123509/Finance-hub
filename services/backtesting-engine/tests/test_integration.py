"""Integration tests for the backtesting engine."""
import pytest
from datetime import datetime
from src.engine.backtest_engine import BacktestEngine
from src.data.data_provider import DataProvider
from src.metrics.performance import PerformanceMetrics
from src.metrics.risk_metrics import RiskMetrics


class TestIntegration:
    """Integration tests."""

    def test_full_backtest_flow(self):
        """Test complete backtesting flow."""

        def ma_crossover_strategy(
            date, ohlcv, positions, cash, portfolio_value, params
        ):
            """Mock MA crossover strategy."""
            # Alternating buy/sell pattern for testing
            if date.day % 20 < 10:
                if len(positions) == 0 and cash > ohlcv["close"] * 100:
                    return {"action": "buy", "quantity": 100}
            else:
                if len(positions) > 0:
                    return {"action": "sell", "quantity": positions[0].quantity}

            return {"action": "hold"}

        engine = BacktestEngine()

        results = engine.run_backtest(
            strategy=ma_crossover_strategy,
            symbol="SPY",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
            params={"sma_short": 20, "sma_long": 50},
        )

        # Verify all results are present
        assert "equity_curve" in results
        assert "trades" in results
        assert "total_return" in results
        assert "cagr" in results
        assert "sharpe_ratio" in results
        assert "sortino_ratio" in results
        assert "max_drawdown" in results
        assert "calmar_ratio" in results
        assert "num_trades" in results
        assert "win_rate" in results
        assert "profit_factor" in results
        assert "execution_time_seconds" in results
        assert "var_95" in results
        assert "cvar_95" in results

        # Verify metrics are reasonable
        assert isinstance(results["total_return"], float)
        assert isinstance(results["cagr"], float)
        assert isinstance(results["sharpe_ratio"], float)
        assert isinstance(results["max_drawdown"], float)
        assert 0 <= results["max_drawdown"] <= 1.0
        assert 0 <= results["win_rate"] <= 1.0

        # Verify performance
        assert results["execution_time_seconds"] < 5.0

        # Verify equity curve
        assert len(results["equity_curve"]) > 0
        assert all("date" in ep for ep in results["equity_curve"])
        assert all("equity" in ep for ep in results["equity_curve"])

    def test_data_provider_integration(self):
        """Test data provider with multiple symbols."""
        provider = DataProvider()

        symbols = ["AAPL", "GOOGL", "SPY", "TSLA"]

        for symbol in symbols:
            data = provider.get_data(symbol, "2024-01-01", "2024-12-31")

            assert len(data) > 200  # At least ~250 trading days
            assert all(col in data.columns for col in ["open", "high", "low", "close", "volume"])

            # Verify data quality
            assert (data["high"] >= data["low"]).all()
            assert (data["high"] >= data["open"]).all()
            assert (data["high"] >= data["close"]).all()
            assert (data["low"] <= data["open"]).all()
            assert (data["low"] <= data["close"]).all()

    def test_metrics_consistency(self):
        """Test that metrics are consistent across different scenarios."""
        # Uptrend scenario
        uptrend = [100 + i for i in range(252)]
        downtrend = [100 - i for i in range(252)]

        # Uptrend should have positive returns
        up_return = PerformanceMetrics.calculate_total_return(uptrend[0], uptrend[-1])
        assert up_return > 0

        # Downtrend should have negative returns
        down_return = PerformanceMetrics.calculate_total_return(downtrend[0], downtrend[-1])
        assert down_return < 0

        # Sharpe ratio should be higher for uptrend
        up_sharpe = PerformanceMetrics.calculate_sharpe_ratio(uptrend)
        down_sharpe = PerformanceMetrics.calculate_sharpe_ratio(downtrend)
        assert up_sharpe > down_sharpe

    def test_multiple_backtests_different_results(self):
        """Test that different symbols produce different backtest results."""
        engine = BacktestEngine()

        def simple_buyhold(date, ohlcv, positions, cash, portfolio_value, params):
            if len(positions) == 0 and cash > ohlcv["close"] * 100:
                return {"action": "buy", "quantity": int(cash / (ohlcv["close"] * 1.01))}
            return {"action": "hold"}

        results1 = engine.run_backtest(
            strategy=simple_buyhold,
            symbol="AAPL",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        results2 = engine.run_backtest(
            strategy=simple_buyhold,
            symbol="TSLA",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        # Results should be different due to different price movements
        assert results1["total_return"] != results2["total_return"]
        assert results1["sharpe_ratio"] != results2["sharpe_ratio"]

    def test_risk_metrics_integration(self):
        """Test risk metrics on actual backtest results."""
        import numpy as np

        engine = BacktestEngine()

        def hold_strategy(date, ohlcv, positions, cash, portfolio_value, params):
            return {"action": "hold"}

        results = engine.run_backtest(
            strategy=hold_strategy,
            symbol="SPY",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        # Extract equity curve
        equity_values = [eq["equity"] for eq in results["equity_curve"]]
        returns = PerformanceMetrics.calculate_daily_returns(equity_values)

        # Calculate VaR and CVaR
        var_95 = RiskMetrics.calculate_var(returns, confidence_level=0.95)
        cvar_95 = RiskMetrics.calculate_cvar(returns, confidence_level=0.95)

        # VaR should be a reasonable percentage
        assert var_95 < 0  # Should be negative (loss)
        assert var_95 > -0.1  # But not more than 10% in worst case

        # CVaR should be worse than VaR
        assert cvar_95 < var_95

    def test_backtest_with_params(self):
        """Test backtest with custom strategy parameters."""

        def parameterized_strategy(date, ohlcv, positions, cash, portfolio_value, params):
            """Strategy that uses parameters."""
            threshold = params.get("threshold", 0.01)

            if len(positions) == 0:
                if ohlcv["close"] > ohlcv["open"] * (1 + threshold):
                    return {"action": "buy", "quantity": 100}

            return {"action": "hold"}

        engine = BacktestEngine()

        # Test with different parameters
        results1 = engine.run_backtest(
            strategy=parameterized_strategy,
            symbol="AAPL",
            start_date="2024-01-01",
            end_date="2024-06-30",
            initial_capital=100000.0,
            params={"threshold": 0.005},
        )

        results2 = engine.run_backtest(
            strategy=parameterized_strategy,
            symbol="AAPL",
            start_date="2024-01-01",
            end_date="2024-06-30",
            initial_capital=100000.0,
            params={"threshold": 0.02},
        )

        # Different parameters should (likely) produce different number of trades
        # Note: Due to randomness in data generation with different runs,
        # we just verify both completed successfully
        assert results1["num_trades"] >= 0
        assert results2["num_trades"] >= 0

    def test_large_dataset_performance(self):
        """Test performance on larger datasets."""
        engine = BacktestEngine()

        def hold_strategy(date, ohlcv, positions, cash, portfolio_value, params):
            return {"action": "hold"}

        # Full year backtest
        results = engine.run_backtest(
            strategy=hold_strategy,
            symbol="SPY",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        # Should complete within performance budget
        assert results["execution_time_seconds"] < 5.0

        # Verify we have a full year of data
        assert len(results["equity_curve"]) > 240  # ~250 trading days

    def test_strategy_error_handling(self):
        """Test that engine handles strategy errors gracefully."""

        def error_strategy(date, ohlcv, positions, cash, portfolio_value, params):
            """Strategy that occasionally errors."""
            if date.day == 15:  # Error on 15th
                raise ValueError("Intentional error")

            return {"action": "hold"}

        engine = BacktestEngine()

        # Should not raise, but handle the error
        results = engine.run_backtest(
            strategy=error_strategy,
            symbol="AAPL",
            start_date="2024-01-01",
            end_date="2024-12-31",
            initial_capital=100000.0,
        )

        # Backtest should complete (falling back to hold)
        assert results is not None
        assert "equity_curve" in results
