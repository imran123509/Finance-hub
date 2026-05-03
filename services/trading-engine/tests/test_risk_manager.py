"""
Tests for Risk Manager
"""

import pytest
import numpy as np
from src.risk.risk_manager import RiskManager
from src.config.settings import settings


class TestRiskManager:
    """Test risk management functionality"""

    @pytest.fixture
    def risk_manager(self):
        """Create risk manager instance"""
        return RiskManager(starting_capital=1000000.0)

    def test_kelly_position_sizing(self, risk_manager):
        """Test Kelly Criterion position sizing"""
        account_equity = 1000000.0
        win_rate = 0.55
        risk_reward_ratio = 2.0
        entry_price = 100.0
        stop_loss_price = 95.0

        position_size = risk_manager.calculate_position_size(
            account_equity,
            win_rate,
            risk_reward_ratio,
            entry_price,
            stop_loss_price,
        )

        # Position size should be positive
        assert position_size > 0

        # Should not exceed max position
        assert position_size * entry_price <= settings.risk.max_position_size

    def test_fixed_fractional_sizing(self, risk_manager):
        """Test fixed fractional position sizing"""
        # Temporarily change method
        original_method = settings.risk.position_sizing_method
        settings.risk.position_sizing_method = "fixed_fractional"

        account_equity = 1000000.0
        win_rate = 0.5
        risk_reward_ratio = 1.0
        entry_price = 100.0
        stop_loss_price = 95.0

        position_size = risk_manager.calculate_position_size(
            account_equity,
            win_rate,
            risk_reward_ratio,
            entry_price,
            stop_loss_price,
        )

        # Position size should be positive
        assert position_size > 0

        # Risk per share is 5
        # Risk amount is 1000000 * 0.02 = 20000
        # Position size should be ~4000 shares
        assert 3000 < position_size < 5000

        # Restore
        settings.risk.position_sizing_method = original_method

    def test_pre_trade_risk_checks(self, risk_manager):
        """Test pre-trade risk validation"""
        account_equity = 1000000.0

        # Normal trade - should pass
        approved, reason = risk_manager.check_pre_trade_risk(
            account_equity,
            "AAPL",
            1000,
            100.0,
        )
        assert approved
        assert "Passed" in reason

        # Oversized position - should fail
        approved, reason = risk_manager.check_pre_trade_risk(
            account_equity,
            "AAPL",
            100000,
            100.0,
        )
        assert not approved
        assert "exceeds max" in reason

    def test_stop_loss_calculation(self, risk_manager):
        """Test stop loss calculation"""
        entry_price = 100.0

        # Fixed stop loss for long
        sl_long = risk_manager.calculate_stop_loss(
            entry_price,
            direction="long",
            method="fixed",
            stop_loss_pct=5.0,
        )
        assert sl_long == 95.0

        # Fixed stop loss for short
        sl_short = risk_manager.calculate_stop_loss(
            entry_price,
            direction="short",
            method="fixed",
            stop_loss_pct=5.0,
        )
        assert sl_short == 105.0

    def test_take_profit_calculation(self, risk_manager):
        """Test take profit calculation"""
        entry_price = 100.0
        stop_loss_price = 95.0

        # 2:1 risk reward
        tp = risk_manager.calculate_take_profit(
            entry_price,
            direction="long",
            risk_reward_ratio=2.0,
            stop_loss_price=stop_loss_price,
        )

        # Risk is 5, reward should be 10
        assert tp == 110.0

    def test_trade_quality_evaluation(self, risk_manager):
        """Test trade quality metrics"""
        metrics = risk_manager.evaluate_trade_quality(
            win_rate=0.60,
            avg_win=100.0,
            avg_loss=50.0,
        )

        assert metrics["risk_reward_ratio"] == 2.0
        assert metrics["profit_factor"] > 1.0
        assert metrics["is_profitable"]
        assert metrics["expectancy"] > 0

    def test_drawdown_calculation(self, risk_manager):
        """Test drawdown calculation"""
        starting_equity = 1000000.0

        # No drawdown initially
        dd = risk_manager._calculate_drawdown(starting_equity)
        assert dd == 0

        # 10% drawdown
        dd = risk_manager._calculate_drawdown(900000.0)
        assert abs(dd - 10.0) < 0.1

        # 20% drawdown
        dd = risk_manager._calculate_drawdown(800000.0)
        assert abs(dd - 20.0) < 0.1

    def test_risk_status(self, risk_manager):
        """Test risk status reporting"""
        account_equity = 1000000.0

        status = risk_manager.get_risk_status(account_equity)

        assert "account_equity" in status
        assert "current_drawdown_pct" in status
        assert "is_circuit_broken" in status
        assert status["account_equity"] == account_equity
        assert status["current_drawdown_pct"] == 0

    def test_circuit_breaker(self, risk_manager):
        """Test circuit breaker functionality"""
        starting_equity = 1000000.0

        # Simulate 25% drawdown (over 20% limit)
        current_equity = 750000.0
        status = risk_manager.get_risk_status(current_equity)

        assert status["current_drawdown_pct"] > 20.0
        assert status["is_circuit_broken"]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
