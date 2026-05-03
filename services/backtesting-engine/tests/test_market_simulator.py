"""Tests for market simulator."""
import pytest
from src.engine.simulator import MarketSimulator, OrderType


@pytest.fixture
def simulator():
    """Create market simulator instance."""
    return MarketSimulator()


def test_market_order_buy(simulator):
    """Test executing a market buy order."""
    fill_price, commission, filled_qty = simulator.execute_order(
        side="buy",
        quantity=100,
        price=100.0,
        order_type=OrderType.MARKET,
        volume=1000000,
    )

    assert fill_price > 100.0  # Should have slippage
    assert commission > 0
    assert filled_qty > 0


def test_market_order_sell(simulator):
    """Test executing a market sell order."""
    fill_price, commission, filled_qty = simulator.execute_order(
        side="sell",
        quantity=100,
        price=100.0,
        order_type=OrderType.MARKET,
        volume=1000000,
    )

    assert fill_price < 100.0  # Should have negative slippage
    assert commission > 0
    assert filled_qty > 0


def test_limit_order_buy_filled(simulator):
    """Test limit buy order that fills."""
    fill_price, commission, filled_qty = simulator.execute_order(
        side="buy",
        quantity=100,
        price=100.0,
        order_type=OrderType.LIMIT,
        limit_price=101.0,
        volume=1000000,
    )

    assert fill_price <= 101.0
    assert filled_qty == 100


def test_limit_order_buy_not_filled(simulator):
    """Test limit buy order that doesn't fill."""
    fill_price, commission, filled_qty = simulator.execute_order(
        side="buy",
        quantity=100,
        price=100.0,
        order_type=OrderType.LIMIT,
        limit_price=99.0,
        volume=1000000,
    )

    assert filled_qty == 0
    assert commission == 0.0


def test_commission_calculation(simulator):
    """Test commission is calculated correctly."""
    _, commission, filled_qty = simulator.execute_order(
        side="buy",
        quantity=100,
        price=100.0,
        order_type=OrderType.MARKET,
    )

    # Commission should be roughly 0.1% of notional value
    notional = 100.0 * filled_qty
    expected_commission = notional * simulator.commission_rate

    assert abs(commission - expected_commission) < expected_commission * 0.1


def test_market_impact(simulator):
    """Test market impact with large order."""
    # Small order
    small_price, _, small_qty = simulator.execute_order(
        side="buy",
        quantity=100,
        price=100.0,
        order_type=OrderType.MARKET,
        volume=10000000,
    )

    # Large order
    large_price, _, large_qty = simulator.execute_order(
        side="buy",
        quantity=1000000,
        price=100.0,
        order_type=OrderType.MARKET,
        volume=1000000,
    )

    # Large order should have worse price due to market impact
    assert large_price > small_price


def test_reproducibility(simulator):
    """Test that results are reproducible with same seed."""
    simulator.set_seed(42)
    fill_price_1, commission_1, qty_1 = simulator.execute_order(
        side="buy", quantity=100, price=100.0, order_type=OrderType.MARKET
    )

    simulator.set_seed(42)
    fill_price_2, commission_2, qty_2 = simulator.execute_order(
        side="buy", quantity=100, price=100.0, order_type=OrderType.MARKET
    )

    assert fill_price_1 == fill_price_2
    assert commission_1 == commission_2
    assert qty_1 == qty_2
