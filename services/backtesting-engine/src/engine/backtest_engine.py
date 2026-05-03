"""Core backtesting engine."""
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional, Callable
import time

from src.engine.simulator import MarketSimulator
from src.data.data_provider import DataProvider
from src.data.models import TradeRecord, EquityPoint
from src.metrics.performance import PerformanceMetrics
from src.metrics.risk_metrics import RiskMetrics


class Position:
    """Track an open position."""

    def __init__(
        self,
        symbol: str,
        side: str,
        quantity: int,
        entry_price: float,
        entry_date: datetime,
        entry_commission: float = 0.0,
    ):
        """Initialize position."""
        self.symbol = symbol
        self.side = side
        self.quantity = quantity
        self.entry_price = entry_price
        self.entry_date = entry_date
        self.entry_commission = entry_commission
        self.current_price = entry_price

    def get_current_value(self) -> float:
        """Get current position value."""
        return self.quantity * self.current_price

    def get_unrealized_pnl(self) -> float:
        """Get unrealized PnL."""
        if self.side == "buy":
            return self.get_current_value() - (self.quantity * self.entry_price)
        else:  # short
            return (self.quantity * self.entry_price) - self.get_current_value()


class BacktestEngine:
    """Core backtesting engine."""

    def __init__(self):
        """Initialize backtesting engine."""
        self.data_provider = DataProvider()
        self.market_simulator = MarketSimulator()

    def run_backtest(
        self,
        strategy: Callable,
        symbol: str,
        start_date: str,
        end_date: str,
        initial_capital: float = 100000.0,
        params: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Run a backtest.

        Args:
            strategy: Callable that takes (date, ohlcv_row, positions, cash, portfolio_value)
                     and returns {"action": "buy"/"sell"/"hold", "quantity": int, "params": dict}
            symbol: Trading symbol
            start_date: Start date (YYYY-MM-DD)
            end_date: End date (YYYY-MM-DD)
            initial_capital: Starting capital
            params: Strategy parameters

        Returns:
            Dict with backtest results
        """
        start_time = time.time()

        if params is None:
            params = {}

        # Load data
        data = self.data_provider.get_data(symbol, start_date, end_date)

        if len(data) == 0:
            raise ValueError(f"No data found for {symbol} between {start_date} and {end_date}")

        # Initialize tracking variables
        cash = initial_capital
        positions: List[Position] = []
        closed_trades: List[TradeRecord] = []
        equity_curve: List[float] = [initial_capital]
        daily_equities: List[float] = [initial_capital]

        dates = data.index.tolist()
        first_date = dates[0]

        # Main backtesting loop
        for idx, date in enumerate(dates):
            ohlcv = data.loc[date]

            # Update position prices (mark-to-market)
            for position in positions:
                position.current_price = ohlcv["close"]

            # Calculate current portfolio value
            positions_value = sum(pos.get_current_value() for pos in positions)
            portfolio_value = cash + positions_value

            # Call strategy
            try:
                signal = strategy(
                    date=date,
                    ohlcv=ohlcv,
                    positions=positions,
                    cash=cash,
                    portfolio_value=portfolio_value,
                    params=params,
                )
            except Exception as e:
                # If strategy fails, just hold
                signal = {"action": "hold"}

            # Process signal
            action = signal.get("action", "hold")
            quantity = signal.get("quantity", 0)

            if action == "buy" and quantity > 0:
                # Execute buy order
                fill_price, commission, filled_qty = self.market_simulator.execute_order(
                    side="buy",
                    quantity=quantity,
                    price=ohlcv["close"],
                    volume=ohlcv["volume"],
                )

                cost = fill_price * filled_qty + commission

                if cash >= cost:
                    # Create position
                    position = Position(
                        symbol=symbol,
                        side="buy",
                        quantity=filled_qty,
                        entry_price=fill_price,
                        entry_date=date,
                        entry_commission=commission,
                    )
                    positions.append(position)
                    cash -= cost

            elif action == "sell" and quantity > 0:
                # Close positions (FIFO)
                remaining_qty = quantity

                while remaining_qty > 0 and positions:
                    position = positions[0]

                    if position.quantity <= remaining_qty:
                        # Close entire position
                        sell_qty = position.quantity
                        remaining_qty -= sell_qty

                        # Execute sell
                        fill_price, commission, _ = self.market_simulator.execute_order(
                            side="sell",
                            quantity=sell_qty,
                            price=ohlcv["close"],
                            volume=ohlcv["volume"],
                        )

                        proceeds = fill_price * sell_qty - commission
                        cash += proceeds

                        # Create trade record
                        trade = TradeRecord(
                            entry_date=position.entry_date,
                            entry_price=position.entry_price,
                            exit_date=date,
                            exit_price=fill_price,
                            side="buy",
                            quantity=sell_qty,
                            entry_commission=position.entry_commission,
                            exit_commission=commission,
                            pnl=proceeds
                            - (position.entry_price * sell_qty + position.entry_commission),
                            pnl_percent=(
                                (fill_price - position.entry_price) / position.entry_price
                            )
                            * 100,
                            holding_period_days=(date - position.entry_date).days,
                        )
                        closed_trades.append(trade)
                        positions.pop(0)
                    else:
                        # Partial close
                        sell_qty = remaining_qty

                        # Execute sell
                        fill_price, commission, _ = self.market_simulator.execute_order(
                            side="sell",
                            quantity=sell_qty,
                            price=ohlcv["close"],
                            volume=ohlcv["volume"],
                        )

                        proceeds = fill_price * sell_qty - commission
                        cash += proceeds

                        # Create trade record
                        trade = TradeRecord(
                            entry_date=position.entry_date,
                            entry_price=position.entry_price,
                            exit_date=date,
                            exit_price=fill_price,
                            side="buy",
                            quantity=sell_qty,
                            entry_commission=position.entry_commission
                            * (sell_qty / position.quantity),
                            exit_commission=commission,
                            pnl=proceeds
                            - (position.entry_price * sell_qty + commission),
                            pnl_percent=(
                                (fill_price - position.entry_price) / position.entry_price
                            )
                            * 100,
                            holding_period_days=(date - position.entry_date).days,
                        )
                        closed_trades.append(trade)

                        # Update position
                        position.quantity -= sell_qty
                        remaining_qty = 0

            # Record equity
            positions_value = sum(pos.get_current_value() for pos in positions)
            current_equity = cash + positions_value
            daily_equities.append(current_equity)

        execution_time = time.time() - start_time

        # Calculate metrics
        equity_curve = daily_equities
        initial_equity = equity_curve[0]
        final_equity = equity_curve[-1]

        # Performance metrics
        total_return = PerformanceMetrics.calculate_total_return(initial_equity, final_equity)
        cagr = PerformanceMetrics.calculate_cagr(
            initial_equity, final_equity, first_date, dates[-1]
        )
        annualized_vol = PerformanceMetrics.calculate_annualized_volatility(equity_curve)
        sharpe_ratio = PerformanceMetrics.calculate_sharpe_ratio(equity_curve)
        sortino_ratio = PerformanceMetrics.calculate_sortino_ratio(equity_curve)
        max_dd, max_dd_duration = PerformanceMetrics.calculate_max_drawdown(equity_curve)
        calmar_ratio = PerformanceMetrics.calculate_calmar_ratio(
            equity_curve, first_date, dates[-1]
        )
        best_day, worst_day = PerformanceMetrics.calculate_best_worst_day(equity_curve)

        # Trade metrics
        trade_metrics = PerformanceMetrics.calculate_trade_metrics(
            [trade.dict() for trade in closed_trades]
        )

        # Risk metrics
        returns = PerformanceMetrics.calculate_daily_returns(equity_curve)
        var_95 = RiskMetrics.calculate_var(returns, confidence_level=0.95)
        cvar_95 = RiskMetrics.calculate_cvar(returns, confidence_level=0.95)

        # Total commissions
        total_commissions = sum(
            trade.entry_commission + trade.exit_commission for trade in closed_trades
        )

        # Build equity points
        equity_points = []
        for i, (date, eq) in enumerate(zip(dates, equity_curve[1:])):  # Skip initial
            positions_val = sum(pos.get_current_value() for pos in positions)
            equity_points.append(
                EquityPoint(
                    date=date,
                    equity=eq,
                    cash=max(0, eq - positions_val),
                    positions_value=max(0, positions_val),
                )
            )

        return {
            "equity_curve": equity_points,
            "trades": closed_trades,
            "total_return": total_return,
            "total_return_percent": total_return * 100,
            "cagr": cagr,
            "annualized_volatility": annualized_vol,
            "sharpe_ratio": sharpe_ratio,
            "sortino_ratio": sortino_ratio,
            "max_drawdown": max_dd,
            "max_drawdown_duration_days": max_dd_duration,
            "calmar_ratio": calmar_ratio,
            "best_day": best_day,
            "worst_day": worst_day,
            "var_95": var_95,
            "cvar_95": cvar_95,
            "total_commissions": total_commissions,
            "execution_time_seconds": execution_time,
            **trade_metrics,
        }
