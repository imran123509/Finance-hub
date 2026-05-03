"""Market simulator for realistic order fills and market impact."""
import numpy as np
from typing import Tuple, Optional
from enum import Enum


class OrderType(str, Enum):
    """Order types."""

    MARKET = "market"
    LIMIT = "limit"


class MarketSimulator:
    """Simulates realistic market conditions and order fills."""

    def __init__(
        self,
        commission_rate: float = 0.001,  # 0.1% commission
        slippage_basis_points: float = 2.0,  # 2 bps slippage
        market_impact_coefficient: float = 0.0001,  # Market impact factor
        partial_fill_probability: float = 0.1,  # 10% chance of partial fill
    ):
        """Initialize market simulator."""
        self.commission_rate = commission_rate
        self.slippage_basis_points = slippage_basis_points
        self.market_impact_coefficient = market_impact_coefficient
        self.partial_fill_probability = partial_fill_probability
        self.rng = np.random.RandomState(42)

    def execute_order(
        self,
        side: str,  # "buy" or "sell"
        quantity: int,
        price: float,
        order_type: str = OrderType.MARKET,
        volume: int = 1000000,  # ADV (Average Daily Volume)
        limit_price: Optional[float] = None,
    ) -> Tuple[float, float, int]:
        """
        Execute an order and return (fill_price, commission, filled_quantity).

        Args:
            side: "buy" or "sell"
            quantity: Number of shares to trade
            price: Current market price
            order_type: "market" or "limit"
            volume: Average daily volume for market impact calculation
            limit_price: For limit orders, the limit price

        Returns:
            Tuple of (fill_price, commission, filled_quantity)
        """
        if order_type == OrderType.LIMIT and limit_price is not None:
            return self._execute_limit_order(
                side, quantity, price, limit_price, volume
            )
        else:
            return self._execute_market_order(side, quantity, price, volume)

    def _execute_market_order(
        self, side: str, quantity: int, price: float, volume: int
    ) -> Tuple[float, float, int]:
        """Execute market order with slippage and impact."""
        # Calculate market impact (larger orders have more impact)
        impact_ratio = min(quantity / volume, 0.1)  # Cap at 10% of ADV
        market_impact = price * self.market_impact_coefficient * impact_ratio

        # Calculate slippage (basis points)
        slippage = price * (self.slippage_basis_points / 10000)

        # Determine fill price
        if side.lower() == "buy":
            fill_price = price + slippage + market_impact
        else:  # sell
            fill_price = price - slippage - market_impact

        # Check for partial fill
        filled_quantity = quantity
        if self.rng.random() < self.partial_fill_probability:
            # Partial fill: get 70-100% of requested quantity
            fill_ratio = self.rng.uniform(0.7, 1.0)
            filled_quantity = int(quantity * fill_ratio)

        # Calculate commission
        commission = fill_price * filled_quantity * self.commission_rate

        return fill_price, commission, filled_quantity

    def _execute_limit_order(
        self,
        side: str,
        quantity: int,
        price: float,
        limit_price: float,
        volume: int,
    ) -> Tuple[float, float, int]:
        """Execute limit order with probability of fill."""
        # For limit orders, there's a probability of being filled
        # Assume limit orders are filled if they're within a reasonable range

        if side.lower() == "buy":
            # Buy limit order: filled if limit >= price
            if limit_price >= price:
                # Order fills at limit price or better
                fill_price = min(limit_price, price)
                filled_quantity = quantity
            else:
                # Order not filled
                return limit_price, 0.0, 0
        else:  # sell
            # Sell limit order: filled if limit <= price
            if limit_price <= price:
                # Order fills at limit price or better
                fill_price = max(limit_price, price)
                filled_quantity = quantity
            else:
                # Order not filled
                return limit_price, 0.0, 0

        # Apply small commission
        commission = fill_price * filled_quantity * self.commission_rate

        return fill_price, commission, filled_quantity

    def simulate_slippage(self, base_price: float, side: str) -> float:
        """Simulate realistic slippage for a price."""
        slippage = base_price * (self.slippage_basis_points / 10000)
        if side.lower() == "buy":
            return base_price + slippage
        else:
            return base_price - slippage

    def set_seed(self, seed: int) -> None:
        """Set random seed for reproducibility."""
        self.rng = np.random.RandomState(seed)
