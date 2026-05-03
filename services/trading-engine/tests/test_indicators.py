"""
Tests for technical indicators
"""

import pytest
import numpy as np
from src.utils.indicators import TechnicalIndicators


class TestTechnicalIndicators:
    """Test technical indicator calculations"""

    @pytest.fixture
    def sample_prices(self):
        """Generate sample price data"""
        np.random.seed(42)
        # Trending prices with some noise
        trend = np.linspace(100, 110, 100)
        noise = np.random.normal(0, 0.5, 100)
        return trend + noise

    def test_sma_calculation(self, sample_prices):
        """Test Simple Moving Average calculation"""
        sma = TechnicalIndicators.sma(sample_prices, period=10)

        # Check length
        assert len(sma) == len(sample_prices)

        # First 9 values should be NaN
        assert np.isnan(sma[0:9]).all()

        # SMA values should exist after period
        assert not np.isnan(sma[10:]).any()

        # SMA should be close to mean of first 10 values
        assert abs(sma[9] - np.mean(sample_prices[0:10])) < 0.1

    def test_ema_calculation(self, sample_prices):
        """Test Exponential Moving Average calculation"""
        ema = TechnicalIndicators.ema(sample_prices, period=10)

        # Check length
        assert len(ema) == len(sample_prices)

        # First 9 values should be NaN
        assert np.isnan(ema[0:9]).all()

        # EMA values should exist after period
        assert not np.isnan(ema[10:]).any()

    def test_rsi_calculation(self, sample_prices):
        """Test RSI calculation"""
        rsi = TechnicalIndicators.rsi(sample_prices, period=14)

        # Check length
        assert len(rsi) == len(sample_prices)

        # RSI should be between 0-100
        valid_rsi = rsi[~np.isnan(rsi)]
        assert (valid_rsi >= 0).all() and (valid_rsi <= 100).all()

    def test_macd_calculation(self, sample_prices):
        """Test MACD calculation"""
        macd_line, signal_line, histogram = TechnicalIndicators.macd(sample_prices)

        # All should have same length
        assert len(macd_line) == len(signal_line) == len(histogram)

        # Histogram is difference
        diff = macd_line - signal_line
        np.testing.assert_array_almost_equal(histogram, diff)

    def test_bollinger_bands(self, sample_prices):
        """Test Bollinger Bands calculation"""
        upper, middle, lower = TechnicalIndicators.bollinger_bands(sample_prices, period=20)

        # All should have same length
        assert len(upper) == len(middle) == len(lower)

        # Upper should be above middle, middle above lower
        valid_idx = ~np.isnan(upper)
        assert (upper[valid_idx] >= middle[valid_idx]).all()
        assert (middle[valid_idx] >= lower[valid_idx]).all()

    def test_atr_calculation(self, sample_prices):
        """Test Average True Range calculation"""
        highs = sample_prices + 0.5
        lows = sample_prices - 0.5

        atr = TechnicalIndicators.atr(highs, lows, sample_prices, period=14)

        # Check length
        assert len(atr) == len(sample_prices)

        # ATR should be positive
        valid_atr = atr[~np.isnan(atr)]
        assert (valid_atr > 0).all()

    def test_z_score_calculation(self, sample_prices):
        """Test Z-score calculation"""
        z_scores = TechnicalIndicators.z_score(sample_prices, period=20)

        # Check length
        assert len(z_scores) == len(sample_prices)

        # First 19 should be NaN
        assert np.isnan(z_scores[0:19]).all()

        # Z-scores should be around 0 for random data
        valid_z = z_scores[~np.isnan(z_scores)]
        assert abs(np.mean(valid_z)) < 1.0  # Mean near 0

    def test_cointegration_score(self, sample_prices):
        """Test cointegration score calculation"""
        x = sample_prices
        y = sample_prices * 1.5 + np.random.normal(0, 0.5, len(sample_prices))

        hedge_ratio, spread_zscore = TechnicalIndicators.cointegration_score(x, y)

        # Hedge ratio should be positive
        assert hedge_ratio > 0

        # Spread Z-score should be a number
        assert isinstance(spread_zscore, (int, float))

    def test_volatility_calculation(self, sample_prices):
        """Test volatility calculation"""
        vol = TechnicalIndicators.volatility(sample_prices, period=20)

        # Check length
        assert len(vol) == len(sample_prices)

        # Volatility should be positive
        valid_vol = vol[~np.isnan(vol)]
        assert (valid_vol >= 0).all()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
