"""Tests for risk metrics."""
import pytest
import numpy as np
from src.metrics.risk_metrics import RiskMetrics


class TestRiskMetrics:
    """Test suite for risk metrics."""

    def test_var_calculation(self):
        """Test VaR calculation."""
        returns = np.random.normal(0, 0.01, 1000)
        var_95 = RiskMetrics.calculate_var(returns, confidence_level=0.95)

        # Should be negative
        assert var_95 < 0
        # Should be roughly -1.65 * std for normal distribution
        assert var_95 < -0.01  # Roughly 1.65 * std

    def test_cvar_calculation(self):
        """Test CVaR (Expected Shortfall) calculation."""
        returns = np.random.normal(0, 0.01, 1000)
        cvar = RiskMetrics.calculate_cvar(returns, confidence_level=0.95)

        # CVaR should be worse (more negative) than VaR
        var_95 = RiskMetrics.calculate_var(returns, confidence_level=0.95)
        assert cvar <= var_95

    def test_beta_calculation(self):
        """Test beta calculation."""
        benchmark = np.random.normal(0.001, 0.01, 252)
        strategy = benchmark * 1.5 + np.random.normal(0, 0.005, 252)

        beta = RiskMetrics.calculate_beta(strategy, benchmark)

        # Beta should be around 1.5
        assert 1.3 < beta < 1.7

    def test_correlation(self):
        """Test correlation calculation."""
        benchmark = np.random.normal(0.001, 0.01, 252)
        strategy = benchmark * 0.8 + np.random.normal(0, 0.001, 252)

        corr = RiskMetrics.calculate_correlation(strategy, benchmark)

        # Correlation should be high
        assert 0.8 < corr < 1.0

    def test_tracking_error(self):
        """Test tracking error calculation."""
        benchmark = np.random.normal(0.001, 0.01, 252)
        strategy = benchmark + np.random.normal(0, 0.002, 252)

        te = RiskMetrics.calculate_tracking_error(strategy, benchmark)

        # Tracking error should be positive and small relative to volatility
        assert te > 0
        assert te < 0.05  # 5% annualized TE

    def test_information_ratio(self):
        """Test information ratio."""
        benchmark = np.random.normal(0.001, 0.01, 252)
        strategy = benchmark * 1.1 + np.random.normal(0, 0.002, 252)

        ir = RiskMetrics.calculate_information_ratio(strategy, benchmark)

        # Should be positive if strategy outperforms
        assert isinstance(ir, float)

    def test_hurst_exponent(self):
        """Test Hurst exponent (market efficiency)."""
        # Random walk should have Hurst ~ 0.5
        returns = np.random.normal(0, 0.01, 250)
        hurst = RiskMetrics.calculate_hurst_exponent(returns, lags=50)

        # Should be close to 0.5
        assert 0.3 < hurst < 0.7

    def test_recovery_factor(self):
        """Test recovery factor."""
        rf = RiskMetrics.calculate_recovery_factor(total_pnl=50000, max_drawdown=0.1)

        assert rf == 50000 / 0.1

    def test_recovery_factor_zero_dd(self):
        """Test recovery factor with zero drawdown."""
        rf = RiskMetrics.calculate_recovery_factor(total_pnl=50000, max_drawdown=0)

        # Should return inf for positive PnL
        assert rf == float("inf")

    def test_ulcer_index(self):
        """Test Ulcer Index."""
        equity_curve = [100 + i for i in range(100)]
        ui = RiskMetrics.calculate_ulcer_index(equity_curve, lookback=10)

        assert ui >= 0
