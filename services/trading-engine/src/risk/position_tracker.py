"""
Position tracking and PnL calculation
Thread-safe position management
"""

from typing import Dict, Optional, Tuple
import numpy as np
from datetime import datetime
from dataclasses import dataclass, field
from src.utils.models import Position


@dataclass
class PositionRecord:
    """Internal position record"""
    strategy_id: str
    symbol: str
    quantity: float
    entry_price: float
    entry_timestamp: datetime
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    current_price: float = 0.0
    trades: list = field(default_factory=list)

    def get_unrealized_pnl(self) -> float:
        """Calculate unrealized P&L"""
        if self.quantity == 0:
            return 0.0
        return (self.current_price - self.entry_price) * self.quantity

    def get_unrealized_pnl_pct(self) -> float:
        """Calculate unrealized P&L percentage"""
        if self.entry_price == 0:
            return 0.0
        return ((self.current_price - self.entry_price) / self.entry_price) * 100


class PositionTracker:
    """Track open positions and calculate PnL"""

    def __init__(self):
        """Initialize position tracker"""
        self.positions: Dict[Tuple[str, str], PositionRecord] = {}
        self.closed_positions: list = []

    def open_position(
        self,
        strategy_id: str,
        symbol: str,
        quantity: float,
        entry_price: float,
        stop_loss: Optional[float] = None,
        take_profit: Optional[float] = None,
    ) -> Position:
        """
        Open or update a position

        Args:
            strategy_id: Strategy identifier
            symbol: Asset symbol
            quantity: Number of shares/contracts
            entry_price: Entry price
            stop_loss: Stop loss price (optional)
            take_profit: Take profit price (optional)

        Returns:
            Position model
        """
        key = (strategy_id, symbol)

        if key in self.positions:
            # Update existing position (pyramid or reduce)
            pos = self.positions[key]
            old_qty = pos.quantity
            old_price = pos.entry_price

            # Recalculate weighted average entry price
            if old_qty * quantity > 0:  # Same direction
                new_qty = old_qty + quantity
                pos.entry_price = (old_price * old_qty + entry_price * quantity) / new_qty
                pos.quantity = new_qty
            else:  # Opposite direction (reducing)
                pos.quantity = old_qty + quantity

            # Update stops if provided
            if stop_loss:
                pos.stop_loss = stop_loss
            if take_profit:
                pos.take_profit = take_profit
        else:
            # New position
            self.positions[key] = PositionRecord(
                strategy_id=strategy_id,
                symbol=symbol,
                quantity=quantity,
                entry_price=entry_price,
                entry_timestamp=datetime.utcnow(),
                stop_loss=stop_loss,
                take_profit=take_profit,
            )

        pos = self.positions[key]
        pos.current_price = entry_price  # Will be updated with market data

        return Position(
            strategy_id=strategy_id,
            symbol=symbol,
            quantity=pos.quantity,
            entry_price=pos.entry_price,
            current_price=pos.current_price,
            entry_timestamp=pos.entry_timestamp,
            unrealized_pnl=pos.get_unrealized_pnl(),
            unrealized_pnl_pct=pos.get_unrealized_pnl_pct(),
            stop_loss=pos.stop_loss,
            take_profit=pos.take_profit,
        )

    def close_position(
        self,
        strategy_id: str,
        symbol: str,
        exit_price: float,
    ) -> Tuple[bool, Dict]:
        """
        Close a position

        Args:
            strategy_id: Strategy identifier
            symbol: Asset symbol
            exit_price: Exit price

        Returns:
            Tuple of (success, position_data)
        """
        key = (strategy_id, symbol)

        if key not in self.positions:
            return False, {}

        pos = self.positions[key]
        pnl = (exit_price - pos.entry_price) * pos.quantity
        pnl_pct = (pnl / (pos.entry_price * pos.quantity)) * 100 if pos.entry_price != 0 else 0

        position_data = {
            "strategy_id": strategy_id,
            "symbol": symbol,
            "quantity": pos.quantity,
            "entry_price": pos.entry_price,
            "exit_price": exit_price,
            "entry_timestamp": pos.entry_timestamp,
            "exit_timestamp": datetime.utcnow(),
            "realized_pnl": pnl,
            "realized_pnl_pct": pnl_pct,
            "duration_seconds": (
                (datetime.utcnow() - pos.entry_timestamp).total_seconds()
            ),
        }

        self.closed_positions.append(position_data)
        del self.positions[key]

        return True, position_data

    def update_market_price(self, symbol: str, price: float) -> None:
        """
        Update market price for all positions in symbol

        Args:
            symbol: Asset symbol
            price: Current market price
        """
        for (strategy_id, sym), pos in self.positions.items():
            if sym == symbol:
                pos.current_price = price

    def get_position(self, strategy_id: str, symbol: str) -> Optional[Position]:
        """Get a specific position"""
        key = (strategy_id, symbol)
        if key not in self.positions:
            return None

        pos = self.positions[key]
        return Position(
            strategy_id=strategy_id,
            symbol=symbol,
            quantity=pos.quantity,
            entry_price=pos.entry_price,
            current_price=pos.current_price,
            entry_timestamp=pos.entry_timestamp,
            unrealized_pnl=pos.get_unrealized_pnl(),
            unrealized_pnl_pct=pos.get_unrealized_pnl_pct(),
            stop_loss=pos.stop_loss,
            take_profit=pos.take_profit,
        )

    def get_positions_by_strategy(self, strategy_id: str) -> list[Position]:
        """Get all positions for a strategy"""
        positions = []
        for (strat_id, symbol), pos in self.positions.items():
            if strat_id == strategy_id:
                positions.append(
                    Position(
                        strategy_id=strat_id,
                        symbol=symbol,
                        quantity=pos.quantity,
                        entry_price=pos.entry_price,
                        current_price=pos.current_price,
                        entry_timestamp=pos.entry_timestamp,
                        unrealized_pnl=pos.get_unrealized_pnl(),
                        unrealized_pnl_pct=pos.get_unrealized_pnl_pct(),
                        stop_loss=pos.stop_loss,
                        take_profit=pos.take_profit,
                    )
                )
        return positions

    def get_all_positions(self) -> list[Position]:
        """Get all open positions"""
        positions = []
        for (strategy_id, symbol), pos in self.positions.items():
            positions.append(
                Position(
                    strategy_id=strategy_id,
                    symbol=symbol,
                    quantity=pos.quantity,
                    entry_price=pos.entry_price,
                    current_price=pos.current_price,
                    entry_timestamp=pos.entry_timestamp,
                    unrealized_pnl=pos.get_unrealized_pnl(),
                    unrealized_pnl_pct=pos.get_unrealized_pnl_pct(),
                    stop_loss=pos.stop_loss,
                    take_profit=pos.take_profit,
                )
            )
        return positions

    def get_total_unrealized_pnl(self) -> float:
        """Get total unrealized P&L across all positions"""
        return sum(pos.get_unrealized_pnl() for pos in self.positions.values())

    def get_gross_exposure(self) -> float:
        """Calculate total gross exposure"""
        return sum(abs(pos.quantity * pos.current_price) for pos in self.positions.values())

    def get_net_exposure(self) -> float:
        """Calculate net exposure (long - short)"""
        return sum(pos.quantity * pos.current_price for pos in self.positions.values())

    def check_stop_loss(self, symbol: str) -> list[Tuple[str, str]]:
        """
        Check which positions have hit stop loss

        Args:
            symbol: Asset symbol

        Returns:
            List of (strategy_id, symbol) tuples
        """
        stopped_out = []
        for (strategy_id, sym), pos in self.positions.items():
            if sym == symbol and pos.stop_loss:
                if pos.quantity > 0 and pos.current_price <= pos.stop_loss:
                    stopped_out.append((strategy_id, symbol))
                elif pos.quantity < 0 and pos.current_price >= pos.stop_loss:
                    stopped_out.append((strategy_id, symbol))
        return stopped_out

    def check_take_profit(self, symbol: str) -> list[Tuple[str, str]]:
        """
        Check which positions have hit take profit

        Args:
            symbol: Asset symbol

        Returns:
            List of (strategy_id, symbol) tuples
        """
        take_profits = []
        for (strategy_id, sym), pos in self.positions.items():
            if sym == symbol and pos.take_profit:
                if pos.quantity > 0 and pos.current_price >= pos.take_profit:
                    take_profits.append((strategy_id, symbol))
                elif pos.quantity < 0 and pos.current_price <= pos.take_profit:
                    take_profits.append((strategy_id, symbol))
        return take_profits
