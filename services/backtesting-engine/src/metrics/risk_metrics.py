"""Risk metrics calculation."""
import numpy as np
import pandas as pd
from typing import Tuple, Optional


class RiskMetrics:
    """Calculate advanced risk metrics."""

    @staticmethod
    def calculate_var(
        returns: np.ndarray,
        confidence_level: float = 0.95,
        method: str = "historical",
    ) -> float:
        """
        Calculate Value at Risk (VaR).

        Args:
            returns: Array of returns
            confidence_level: Confidence level (e.g., 0.95 for 95%)
            method: "historical" or "parametric"

        Returns:
            VaR as a percentage
        """
        if len(returns) == 0:
            return 0.0

        if method == "historical":
            return np.percentile(returns, (1 - confidence_level) * 100)
        elif method == "parametric":
            # Assume normal distribution
            mean = np.mean(returns)
            std = np.std(returns)
            z_score = np.percentile(np.random.standard_normal(100000), (1 - confidence_level) * 100)
            return mean + z_score * std
        else:
            return np.percentile(returns, (1 - confidence_level) * 100)

    @staticmethod
    def calculate_cvar(
        returns: np.ndarray,
        confidence_level: float = 0.95,
    ) -> float:
        """
        Calculate Conditional VaR (Expected Shortfall).

        Args:
            returns: Array of returns
            confidence_level: Confidence level (e.g., 0.95 for 95%)

        Returns:
            CVaR as a percentage
        """
        if len(returns) == 0:
            return 0.0

        var = RiskMetrics.calculate_var(returns, confidence_level, "historical")
        return np.mean(returns[returns <= var])

    @staticmethod
    def calculate_beta(
        strategy_returns: np.ndarray,
        benchmark_returns: np.ndarray,
    ) -> float:
        """
        Calculate beta vs a benchmark.

        Args:
            strategy_returns: Strategy daily returns
            benchmark_returns: Benchmark daily returns

        Returns:
            Beta coefficient
        """
        if len(strategy_returns) != len(benchmark_returns) or len(strategy_returns) < 2:
            return 0.0

        covariance = np.cov(strategy_returns, benchmark_returns)[0, 1]
        benchmark_variance = np.var(benchmark_returns)

        if benchmark_variance == 0:
            return 0.0

        return covariance / benchmark_variance

    @staticmethod
    def calculate_correlation(
        strategy_returns: np.ndarray,
        benchmark_returns: np.ndarray,
    ) -> float:
        """Calculate correlation with benchmark."""
        if len(strategy_returns) != len(benchmark_returns) or len(strategy_returns) < 2:
            return 0.0

        return np.corrcoef(strategy_returns, benchmark_returns)[0, 1]

    @staticmethod
    def calculate_tracking_error(
        strategy_returns: np.ndarray,
        benchmark_returns: np.ndarray,
        periods_per_year: int = 252,
    ) -> float:
        """
        Calculate tracking error (annualized).

        Args:
            strategy_returns: Strategy daily returns
            benchmark_returns: Benchmark daily returns
            periods_per_year: Trading periods per year

        Returns:
            Annualized tracking error
        """
        if len(strategy_returns) != len(benchmark_returns) or len(strategy_returns) < 2:
            return 0.0

        tracking_error = strategy_returns - benchmark_returns
        daily_te = np.std(tracking_error)
        annualized_te = daily_te * np.sqrt(periods_per_year)

        return annualized_te

    @staticmethod
    def calculate_information_ratio(
        strategy_returns: np.ndarray,
        benchmark_returns: np.ndarray,
        periods_per_year: int = 252,
    ) -> float:
        """
        Calculate information ratio.

        Args:
            strategy_returns: Strategy daily returns
            benchmark_returns: Benchmark daily returns
            periods_per_year: Trading periods per year

        Returns:
            Information ratio
        """
        if len(strategy_returns) != len(benchmark_returns) or len(strategy_returns) < 2:
            return 0.0

        excess_returns = strategy_returns - benchmark_returns
        mean_excess = np.mean(excess_returns)
        te = RiskMetrics.calculate_tracking_error(
            strategy_returns, benchmark_returns, periods_per_year
        )

        if te == 0:
            return 0.0

        # Annualize
        daily_ir = mean_excess / te
        annualized_ir = daily_ir * np.sqrt(periods_per_year)

        return annualized_ir

    @staticmethod
    def calculate_hurst_exponent(returns: np.ndarray, lags: int = 100) -> float:
        """
        Calculate Hurst Exponent (measure of market efficiency).

        Returns < 0.5: mean-reverting
        Returns = 0.5: random walk
        Returns > 0.5: trending
        """
        if len(returns) < lags + 1:
            return 0.5

        tau = []
        for lag in range(1, lags + 1):
            # Calculate variance of returns at different lags
            r = np.cumsum(returns)
            mean_r = np.mean(r)
            deviate = r - mean_r

            # Rescaled range
            minimum = np.min(deviate[:lag])
            maximum = np.max(deviate[:lag])
            rs = (maximum - minimum) / np.std(returns[:lag])

            tau.append(rs)

        # Estimate Hurst exponent
        tau = np.array(tau)
        log_tau = np.log(tau)
        log_lags = np.log(np.arange(1, lags + 1))

        # Linear regression
        coeffs = np.polyfit(log_lags, log_tau, 1)
        hurst = coeffs[0]

        return hurst

    @staticmethod
    def calculate_recovery_factor(
        total_pnl: float,
        max_drawdown: float,
    ) -> float:
        """
        Calculate recovery factor (total profit / max drawdown).

        Higher is better (needs less profit to recover from worst drawdown).
        """
        if max_drawdown == 0:
            return 0.0 if total_pnl <= 0 else float("inf")

        return total_pnl / max_drawdown

    @staticmethod
    def calculate_ulcer_index(
        equity_curve: list,
        lookback: int = 14,
    ) -> float:
        """
        Calculate Ulcer Index (measure of downside volatility).

        Lower is better.
        """
        if len(equity_curve) < lookback:
            return 0.0

        equity_array = np.array(equity_curve)

        # Calculate rolling maximum
        rolling_max = pd.Series(equity_array).rolling(window=lookback).max().values

        # Calculate drawdown at each point
        drawdowns = np.zeros(len(equity_array))
        for i in range(len(equity_array)):
            if i < lookback - 1:
                drawdowns[i] = 0
            else:
                drawdowns[i] = ((equity_array[i] - rolling_max[i]) / rolling_max[i]) ** 2

        # Ulcer index is square root of average squared drawdowns
        ui = np.sqrt(np.mean(drawdowns[lookback - 1 :]))

        return ui
