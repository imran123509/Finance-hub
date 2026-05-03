"""
Risk Manager - Comprehensive risk controls
Position sizing, stop loss, exposure limits, circuit breakers
"""

import numpy as np
from typing import Dict, Optional, Tuple
from datetime import datetime
from src.config.settings import settings
from src.utils.logger import get_logger
from src.risk.position_tracker import PositionTracker

logger = get_logger(__name__)


class RiskManager:
    """Comprehensive risk management system"""

    def __init__(self, starting_capital: float = 1000000.0):
        """
        Initialize risk manager

        Args:
            starting_capital: Initial trading capital
        """
        self.starting_capital = starting_capital
        self.position_tracker = PositionTracker()
        self.peak_equity = starting_capital
        self.drawdown_history: Dict[str, float] = {}

    def calculate_position_size(
        self,
        account_equity: float,
        win_rate: float,
        risk_reward_ratio: float,
        entry_price: float,
        stop_loss_price: float,
    ) -> float:
        """
        Calculate position size using Kelly Criterion or Fixed Fractional

        Args:
            account_equity: Current account equity
            win_rate: Historical win rate (0-1)
            risk_reward_ratio: Ratio of win/loss amount
            entry_price: Entry price
            stop_loss_price: Stop loss price

        Returns:
            Position size (number of shares)
        """
        if settings.risk.position_sizing_method == "kelly":
            return self._kelly_position_size(
                account_equity, win_rate, risk_reward_ratio, entry_price, stop_loss_price
            )
        else:
            return self._fixed_fractional_position_size(
                account_equity, entry_price, stop_loss_price
            )

    def _kelly_position_size(
        self,
        account_equity: float,
        win_rate: float,
        risk_reward_ratio: float,
        entry_price: float,
        stop_loss_price: float,
    ) -> float:
        """
        Calculate position size using Kelly Criterion

        Kelly % = (win_rate * risk_reward_ratio - (1 - win_rate)) / risk_reward_ratio

        Args:
            account_equity: Current account equity
            win_rate: Historical win rate (0-1)
            risk_reward_ratio: Ratio of win/loss
            entry_price: Entry price
            stop_loss_price: Stop loss price

        Returns:
            Position size
        """
        # Ensure valid inputs
        if win_rate <= 0 or win_rate >= 1:
            win_rate = 0.5
        if risk_reward_ratio <= 0:
            risk_reward_ratio = 1.0

        # Kelly formula
        kelly_pct = (win_rate * risk_reward_ratio - (1 - win_rate)) / risk_reward_ratio

        # Apply Kelly fraction (usually 25% of Kelly for safety)
        kelly_pct = max(0, kelly_pct * settings.risk.kelly_fraction)

        # Don't risk more than 1% of equity per trade
        kelly_pct = min(kelly_pct, 0.01)

        # Calculate risk per share
        risk_per_share = abs(entry_price - stop_loss_price)
        if risk_per_share == 0:
            risk_per_share = entry_price * 0.02  # Default 2% risk if invalid SL

        # Position size
        risk_amount = account_equity * kelly_pct
        position_size = risk_amount / risk_per_share

        # Cap at max position size
        max_shares = settings.risk.max_position_size / entry_price
        position_size = min(position_size, max_shares)

        logger.info(
            f"Kelly position sizing: kelly_pct={kelly_pct:.4f}, "
            f"position_size={position_size:.2f}"
        )

        return position_size

    def _fixed_fractional_position_size(
        self,
        account_equity: float,
        entry_price: float,
        stop_loss_price: float,
    ) -> float:
        """
        Calculate position size using Fixed Fractional method

        Risk 2% of equity per trade

        Args:
            account_equity: Current account equity
            entry_price: Entry price
            stop_loss_price: Stop loss price

        Returns:
            Position size
        """
        risk_pct = settings.risk.fixed_fractional_pct / 100.0
        risk_amount = account_equity * risk_pct

        risk_per_share = abs(entry_price - stop_loss_price)
        if risk_per_share == 0:
            risk_per_share = entry_price * 0.02  # Default 2% risk

        position_size = risk_amount / risk_per_share

        # Cap at max position size
        max_shares = settings.risk.max_position_size / entry_price
        position_size = min(position_size, max_shares)

        logger.info(
            f"Fixed fractional sizing: risk_amount={risk_amount:.2f}, "
            f"position_size={position_size:.2f}"
        )

        return position_size

    def check_pre_trade_risk(
        self,
        account_equity: float,
        symbol: str,
        quantity: float,
        entry_price: float,
    ) -> Tuple[bool, str]:
        """
        Perform pre-trade risk checks

        Args:
            account_equity: Current account equity
            symbol: Asset symbol
            quantity: Proposed trade quantity
            entry_price: Entry price

        Returns:
            Tuple of (approved, reason)
        """
        trade_value = abs(quantity * entry_price)

        # Check 1: Max position size
        if trade_value > settings.risk.max_position_size:
            return False, f"Position size ${trade_value:.2f} exceeds max ${settings.risk.max_position_size:.2f}"

        # Check 2: Gross exposure limit
        gross_exposure = self.position_tracker.get_gross_exposure() + trade_value
        if gross_exposure > settings.risk.max_gross_exposure:
            return False, f"Gross exposure ${gross_exposure:.2f} exceeds limit ${settings.risk.max_gross_exposure:.2f}"

        # Check 3: Net exposure limit
        net_exposure = self.position_tracker.get_net_exposure()
        if quantity > 0:
            new_net = net_exposure + trade_value
        else:
            new_net = net_exposure - trade_value

        if abs(new_net) > settings.risk.max_net_exposure:
            return False, f"Net exposure ${abs(new_net):.2f} exceeds limit ${settings.risk.max_net_exposure:.2f}"

        # Check 4: Max drawdown circuit breaker
        current_drawdown = self._calculate_drawdown(account_equity)
        if current_drawdown > settings.risk.max_drawdown_pct:
            return False, f"Drawdown {current_drawdown:.2f}% exceeds max {settings.risk.max_drawdown_pct}%"

        return True, "Passed pre-trade risk checks"

    def _calculate_drawdown(self, current_equity: float) -> float:
        """
        Calculate current drawdown percentage

        Args:
            current_equity: Current account equity

        Returns:
            Drawdown as percentage
        """
        if current_equity > self.peak_equity:
            self.peak_equity = current_equity

        drawdown = ((self.peak_equity - current_equity) / self.peak_equity) * 100
        return max(0, drawdown)

    def calculate_stop_loss(
        self,
        entry_price: float,
        direction: str = "long",
        method: str = "fixed",
        stop_loss_pct: Optional[float] = None,
        atr: Optional[float] = None,
    ) -> float:
        """
        Calculate stop loss price

        Args:
            entry_price: Entry price
            direction: 'long' or 'short'
            method: 'fixed', 'trailing', or 'volatility'
            stop_loss_pct: Stop loss percentage (for fixed method)
            atr: Average True Range (for volatility method)

        Returns:
            Stop loss price
        """
        if method == "fixed":
            pct = stop_loss_pct or settings.risk.stop_loss_pct
            if direction == "long":
                return entry_price * (1 - pct / 100.0)
            else:
                return entry_price * (1 + pct / 100.0)

        elif method == "volatility" and atr:
            # Use ATR multiples for stop loss (2x ATR typical)
            if direction == "long":
                return entry_price - (2 * atr)
            else:
                return entry_price + (2 * atr)

        else:
            # Default to fixed method
            pct = stop_loss_pct or settings.risk.stop_loss_pct
            if direction == "long":
                return entry_price * (1 - pct / 100.0)
            else:
                return entry_price * (1 + pct / 100.0)

    def calculate_take_profit(
        self,
        entry_price: float,
        direction: str = "long",
        risk_reward_ratio: float = 2.0,
        stop_loss_price: Optional[float] = None,
    ) -> float:
        """
        Calculate take profit price

        Args:
            entry_price: Entry price
            direction: 'long' or 'short'
            risk_reward_ratio: Ratio of risk to reward
            stop_loss_price: Stop loss price for calculation

        Returns:
            Take profit price
        """
        if stop_loss_price:
            risk = abs(entry_price - stop_loss_price)
            reward = risk * risk_reward_ratio

            if direction == "long":
                return entry_price + reward
            else:
                return entry_price - reward
        else:
            # Use percentage based on risk_reward_ratio
            pct = settings.risk.stop_loss_pct * risk_reward_ratio

            if direction == "long":
                return entry_price * (1 + pct / 100.0)
            else:
                return entry_price * (1 - pct / 100.0)

    def evaluate_trade_quality(
        self,
        win_rate: float,
        avg_win: float,
        avg_loss: float,
    ) -> Dict:
        """
        Evaluate trade quality metrics

        Args:
            win_rate: Historical win rate
            avg_win: Average winning trade size
            avg_loss: Average losing trade size

        Returns:
            Dictionary of quality metrics
        """
        if avg_loss == 0:
            avg_loss = avg_win * 0.5

        risk_reward_ratio = avg_win / avg_loss if avg_loss != 0 else 1.0
        profit_factor = (win_rate * avg_win) / ((1 - win_rate) * avg_loss) if avg_loss != 0 else 0
        expectancy = (win_rate * avg_win) - ((1 - win_rate) * avg_loss)

        return {
            "win_rate": win_rate,
            "risk_reward_ratio": risk_reward_ratio,
            "profit_factor": profit_factor,
            "expectancy": expectancy,
            "is_profitable": expectancy > 0,
            "quality_score": min(profit_factor, 3.0),  # Capped at 3.0
        }

    def get_risk_status(self, account_equity: float) -> Dict:
        """
        Get overall risk status

        Args:
            account_equity: Current account equity

        Returns:
            Dictionary of risk metrics
        """
        total_positions = len(self.position_tracker.positions)
        gross_exposure = self.position_tracker.get_gross_exposure()
        net_exposure = self.position_tracker.get_net_exposure()
        unrealized_pnl = self.position_tracker.get_total_unrealized_pnl()
        drawdown = self._calculate_drawdown(account_equity)

        return {
            "account_equity": account_equity,
            "total_positions": total_positions,
            "gross_exposure": gross_exposure,
            "gross_exposure_pct": (gross_exposure / account_equity * 100) if account_equity > 0 else 0,
            "net_exposure": net_exposure,
            "net_exposure_pct": (net_exposure / account_equity * 100) if account_equity > 0 else 0,
            "unrealized_pnl": unrealized_pnl,
            "unrealized_pnl_pct": (unrealized_pnl / account_equity * 100) if account_equity > 0 else 0,
            "current_drawdown_pct": drawdown,
            "max_drawdown_allowed": settings.risk.max_drawdown_pct,
            "is_circuit_broken": drawdown > settings.risk.max_drawdown_pct,
        }
