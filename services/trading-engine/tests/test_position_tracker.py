"""
Tests for Position Tracker
"""

import pytest
from datetime import datetime
from src.risk.position_tracker import PositionTracker


class TestPositionTracker:
    """Test position tracking functionality"""

    @pytest.fixture
    def tracker(self):
        """Create position tracker"""
        return PositionTracker()

    def test_open_position(self, tracker):
        """Test opening a position"""
        position = tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
            stop_loss=145.0,
            take_profit=160.0,
        )

        assert position.symbol == "AAPL"
        assert position.quantity == 100
        assert position.entry_price == 150.0
        assert position.stop_loss == 145.0

    def test_position_update_same_direction(self, tracker):
        """Test adding to existing position (pyramiding)"""
        # Open initial position
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
        )

        # Add to position
        position = tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=50,
            entry_price=151.0,
        )

        # Should have weighted average entry price
        assert position.quantity == 150
        expected_avg = (100 * 150.0 + 50 * 151.0) / 150
        assert abs(position.entry_price - expected_avg) < 0.01

    def test_position_reduction(self, tracker):
        """Test reducing a position"""
        # Open position
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
        )

        # Reduce position
        position = tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=-50,
            entry_price=151.0,
        )

        assert position.quantity == 50

    def test_close_position(self, tracker):
        """Test closing a position"""
        # Open position
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
        )

        # Close position
        success, data = tracker.close_position(
            strategy_id="test-1",
            symbol="AAPL",
            exit_price=155.0,
        )

        assert success
        assert data["realized_pnl"] == 500.0  # (155-150)*100
        assert data["realized_pnl_pct"] == pytest.approx(3.33, abs=0.1)

    def test_update_market_price(self, tracker):
        """Test market price updates"""
        # Open position
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
        )

        # Update price
        tracker.update_market_price("AAPL", 152.0)

        position = tracker.get_position("test-1", "AAPL")
        assert position.current_price == 152.0
        assert position.unrealized_pnl == 200.0

    def test_stop_loss_check(self, tracker):
        """Test stop loss checking"""
        # Open position with stop loss
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
            stop_loss=145.0,
        )

        # Price above stop loss - no trigger
        tracker.update_market_price("AAPL", 148.0)
        stopped = tracker.check_stop_loss("AAPL")
        assert len(stopped) == 0

        # Price at stop loss - trigger
        tracker.update_market_price("AAPL", 144.0)
        stopped = tracker.check_stop_loss("AAPL")
        assert len(stopped) == 1

    def test_take_profit_check(self, tracker):
        """Test take profit checking"""
        # Open position with take profit
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
            take_profit=155.0,
        )

        # Price below take profit - no trigger
        tracker.update_market_price("AAPL", 154.0)
        tp = tracker.check_take_profit("AAPL")
        assert len(tp) == 0

        # Price at take profit - trigger
        tracker.update_market_price("AAPL", 156.0)
        tp = tracker.check_take_profit("AAPL")
        assert len(tp) == 1

    def test_exposure_calculation(self, tracker):
        """Test exposure calculations"""
        # Open long position
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
        )

        # Open short position
        tracker.open_position(
            strategy_id="test-1",
            symbol="MSFT",
            quantity=-50,
            entry_price=300.0,
        )

        tracker.update_market_price("AAPL", 150.0)
        tracker.update_market_price("MSFT", 300.0)

        gross_exposure = tracker.get_gross_exposure()
        net_exposure = tracker.get_net_exposure()

        # Gross: |100*150| + |-50*300| = 15000 + 15000 = 30000
        assert gross_exposure == 30000.0

        # Net: (100*150) + (-50*300) = 15000 - 15000 = 0
        assert net_exposure == 0.0

    def test_get_positions_by_strategy(self, tracker):
        """Test getting positions filtered by strategy"""
        # Open positions for different strategies
        tracker.open_position(
            strategy_id="strat-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
        )

        tracker.open_position(
            strategy_id="strat-2",
            symbol="MSFT",
            quantity=50,
            entry_price=300.0,
        )

        positions = tracker.get_positions_by_strategy("strat-1")
        assert len(positions) == 1
        assert positions[0].symbol == "AAPL"

    def test_pnl_calculation(self, tracker):
        """Test PnL calculations"""
        # Open position
        tracker.open_position(
            strategy_id="test-1",
            symbol="AAPL",
            quantity=100,
            entry_price=150.0,
        )

        tracker.update_market_price("AAPL", 152.5)

        total_pnl = tracker.get_total_unrealized_pnl()
        assert total_pnl == 250.0  # (152.5-150)*100


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
