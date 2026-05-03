"""Performance metrics calculation."""
import numpy as np
import pandas as pd
from typing import Dict, List, Tuple, Optional
from datetime import datetime


class PerformanceMetrics:
    """Calculate comprehensive performance metrics."""

    RISK_FREE_RATE = 0.04  # 4% annual risk-free rate

    @staticmethod
    def calculate_total_return(initial_equity: float, final_equity: float) -> float:
        """Calculate total return as percentage."""
        return (final_equity - initial_equity) / initial_equity

    @staticmethod
    def calculate_cagr(
        initial_equity: float,
        final_equity: float,
        start_date: datetime,
        end_date: datetime,
    ) -> float:
        """Calculate Compound Annual Growth Rate."""
        years = (end_date - start_date).days / 365.25
        if years <= 0 or initial_equity <= 0:
            return 0.0
        cagr = (final_equity / initial_equity) ** (1 / years) - 1
        return cagr

    @staticmethod
    def calculate_annualized_volatility(
        equity_curve: List[float],
        periods_per_year: int = 252,  # Trading days
    ) -> float:
        """Calculate annualized volatility of equity curve."""
        if len(equity_curve) < 2:
            return 0.0

        equity_array = np.array(equity_curve)
        returns = np.diff(equity_array) / equity_array[:-1]

        if len(returns) == 0:
            return 0.0

        daily_vol = np.std(returns)
        annualized_vol = daily_vol * np.sqrt(periods_per_year)
        return annualized_vol

    @staticmethod
    def calculate_sharpe_ratio(
        equity_curve: List[float],
        periods_per_year: int = 252,
        risk_free_rate: float = RISK_FREE_RATE,
    ) -> float:
        """Calculate annualized Sharpe ratio."""
        if len(equity_curve) < 2:
            return 0.0

        equity_array = np.array(equity_curve)
        returns = np.diff(equity_array) / equity_array[:-1]

        if len(returns) == 0:
            return 0.0

        mean_return = np.mean(returns)
        std_return = np.std(returns)

        if std_return == 0:
            return 0.0

        daily_risk_free = risk_free_rate / periods_per_year
        sharpe = (mean_return - daily_risk_free) / std_return * np.sqrt(periods_per_year)
        return sharpe

    @staticmethod
    def calculate_sortino_ratio(
        equity_curve: List[float],
        periods_per_year: int = 252,
        risk_free_rate: float = RISK_FREE_RATE,
    ) -> float:
        """Calculate annualized Sortino ratio (downside volatility only)."""
        if len(equity_curve) < 2:
            return 0.0

        equity_array = np.array(equity_curve)
        returns = np.diff(equity_array) / equity_array[:-1]

        if len(returns) == 0:
            return 0.0

        mean_return = np.mean(returns)
        daily_risk_free = risk_free_rate / periods_per_year

        # Downside deviation: only negative returns
        downside_returns = returns[returns < daily_risk_free]
        if len(downside_returns) == 0:
            return float("inf") if mean_return > daily_risk_free else 0.0

        downside_std = np.std(downside_returns)
        if downside_std == 0:
            return 0.0

        sortino = (mean_return - daily_risk_free) / downside_std * np.sqrt(periods_per_year)
        return sortino

    @staticmethod
    def calculate_max_drawdown(equity_curve: List[float]) -> Tuple[float, int]:
        """
        Calculate maximum drawdown and duration.

        Returns:
            Tuple of (max_drawdown_percent, duration_days)
        """
        if len(equity_curve) < 2:
            return 0.0, 0

        equity_array = np.array(equity_curve)
        cummax = np.maximum.accumulate(equity_array)
        drawdown = (equity_array - cummax) / cummax

        max_dd = np.min(drawdown)
        max_dd_idx = np.argmin(drawdown)

        # Find drawdown duration
        # Find the peak before the max drawdown
        peak_idx = np.argmax(equity_array[:max_dd_idx + 1])
        # Find the recovery (when equity recovers to the peak)
        recovery_idx = max_dd_idx
        for i in range(max_dd_idx + 1, len(equity_array)):
            if equity_array[i] >= equity_array[peak_idx]:
                recovery_idx = i
                break
        else:
            recovery_idx = len(equity_array) - 1

        duration = recovery_idx - peak_idx

        return abs(max_dd), duration

    @staticmethod
    def calculate_calmar_ratio(
        equity_curve: List[float],
        start_date: datetime,
        end_date: datetime,
    ) -> float:
        """Calculate Calmar ratio (CAGR / Max Drawdown)."""
        if len(equity_curve) < 2:
            return 0.0

        initial = equity_curve[0]
        final = equity_curve[-1]
        max_dd, _ = PerformanceMetrics.calculate_max_drawdown(equity_curve)

        if max_dd == 0:
            return 0.0

        cagr = PerformanceMetrics.calculate_cagr(initial, final, start_date, end_date)
        return cagr / max_dd if max_dd != 0 else 0.0

    @staticmethod
    def calculate_trade_metrics(trades: List[Dict]) -> Dict[str, float]:
        """Calculate metrics related to trades."""
        if not trades:
            return {
                "num_trades": 0,
                "num_winning_trades": 0,
                "num_losing_trades": 0,
                "win_rate": 0.0,
                "profit_factor": 0.0,
                "avg_win_loss_ratio": 0.0,
                "best_trade": 0.0,
                "worst_trade": 0.0,
                "avg_holding_period_days": 0.0,
            }

        pnl_values = [trade["pnl"] for trade in trades if trade["pnl"] != 0]
        winning_trades = [pnl for pnl in pnl_values if pnl > 0]
        losing_trades = [pnl for pnl in pnl_values if pnl < 0]

        num_trades = len(trades)
        num_winning = len(winning_trades)
        num_losing = len(losing_trades)

        win_rate = num_winning / num_trades if num_trades > 0 else 0.0

        gross_profit = sum(winning_trades) if winning_trades else 0.0
        gross_loss = abs(sum(losing_trades)) if losing_trades else 0.0
        profit_factor = gross_profit / gross_loss if gross_loss > 0 else 0.0

        avg_win = np.mean(winning_trades) if winning_trades else 0.0
        avg_loss = abs(np.mean(losing_trades)) if losing_trades else 1.0
        avg_win_loss_ratio = avg_win / avg_loss if avg_loss > 0 else 0.0

        best_trade = max(pnl_values) if pnl_values else 0.0
        worst_trade = min(pnl_values) if pnl_values else 0.0

        # Average holding period
        holding_periods = [
            trade["holding_period_days"]
            for trade in trades
            if trade["holding_period_days"] is not None
        ]
        avg_holding = np.mean(holding_periods) if holding_periods else 0.0

        return {
            "num_trades": num_trades,
            "num_winning_trades": num_winning,
            "num_losing_trades": num_losing,
            "win_rate": win_rate,
            "profit_factor": profit_factor,
            "avg_win_loss_ratio": avg_win_loss_ratio,
            "best_trade": best_trade,
            "worst_trade": worst_trade,
            "avg_holding_period_days": avg_holding,
        }

    @staticmethod
    def calculate_daily_returns(equity_curve: List[float]) -> np.ndarray:
        """Calculate daily returns from equity curve."""
        equity_array = np.array(equity_curve)
        returns = np.diff(equity_array) / equity_array[:-1]
        return returns

    @staticmethod
    def calculate_best_worst_day(equity_curve: List[float]) -> Tuple[float, float]:
        """Calculate best and worst day performance."""
        returns = PerformanceMetrics.calculate_daily_returns(equity_curve)
        if len(returns) == 0:
            return 0.0, 0.0

        best_day = np.max(returns)
        worst_day = np.min(returns)
        return best_day, worst_day
