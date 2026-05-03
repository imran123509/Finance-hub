"""Tests for performance metrics."""
import pytest
import numpy as np
from datetime import datetime
from src.metrics.performance import PerformanceMetrics


class TestPerformanceMetrics:
    """Test suite for performance metrics."""

    def test_total_return(self):
        """Test total return calculation."""
        ret = PerformanceMetrics.calculate_total_return(100000, 110000)
        assert ret == 0.1
        assert ret == pytest.approx(0.1)

    def test_cagr(self):
        """Test CAGR calculation."""
        start = datetime(2024, 1, 1)
        end = datetime(2025, 1, 1)
        cagr = PerformanceMetrics.calculate_cagr(100000, 110000, start, end)
        assert 0.09 < cagr < 0.11  # Approximately 10%

    def test_annualized_volatility(self):
        """Test annualized volatility."""
        # Constant returns should have zero volatility
        equity_curve = [100.0 + i * 1 for i in range(252)]
        vol = PerformanceMetrics.calculate_annualized_volatility(equity_curve)
        assert vol > 0  # Small due to linear growth

        # Highly volatile returns
        volatile_curve = [100.0] + [100.0 + np.random.randn() * 5 for _ in range(251)]
        vol_high = PerformanceMetrics.calculate_annualized_volatility(volatile_curve)
        assert vol_high > vol

    def test_sharpe_ratio(self):
        """Test Sharpe ratio calculation."""
        # Positive return with low volatility -> high Sharpe
        equity_curve = [100.0 + i * 0.5 for i in range(252)]
        sharpe = PerformanceMetrics.calculate_sharpe_ratio(equity_curve)
        assert sharpe > 0

    def test_sortino_ratio(self):
        """Test Sortino ratio."""
        equity_curve = [100.0 + i * 0.5 for i in range(252)]
        sortino = PerformanceMetrics.calculate_sortino_ratio(equity_curve)
        assert sortino > 0

    def test_max_drawdown(self):
        """Test max drawdown calculation."""
        # Steady increase then decline
        equity_curve = list(range(100, 150)) + list(range(150, 100, -1))
        dd, duration = PerformanceMetrics.calculate_max_drawdown(equity_curve)

        assert dd > 0
        assert duration > 0

    def test_calmar_ratio(self):
        """Test Calmar ratio."""
        start = datetime(2024, 1, 1)
        end = datetime(2024, 12, 31)
        equity_curve = [100000.0 + i * 100 for i in range(252)]
        calmar = PerformanceMetrics.calculate_calmar_ratio(equity_curve, start, end)
        assert isinstance(calmar, float)

    def test_trade_metrics_empty(self):
        """Test trade metrics with no trades."""
        metrics = PerformanceMetrics.calculate_trade_metrics([])
        assert metrics["num_trades"] == 0
        assert metrics["win_rate"] == 0.0

    def test_trade_metrics_with_trades(self):
        """Test trade metrics with sample trades."""
        trades = [
            {"pnl": 100, "holding_period_days": 5},
            {"pnl": 50, "holding_period_days": 3},
            {"pnl": -30, "holding_period_days": 2},
        ]
        metrics = PerformanceMetrics.calculate_trade_metrics(trades)

        assert metrics["num_trades"] == 3
        assert metrics["num_winning_trades"] == 2
        assert metrics["num_losing_trades"] == 1
        assert metrics["win_rate"] == pytest.approx(2 / 3)
        assert metrics["best_trade"] == 100
        assert metrics["worst_trade"] == -30

    def test_best_worst_day(self):
        """Test best and worst day calculation."""
        equity_curve = [100, 105, 103, 108, 102, 110]
        best, worst = PerformanceMetrics.calculate_best_worst_day(equity_curve)

        assert best > 0  # 108/103 - 1
        assert worst < 0  # 102/108 - 1
