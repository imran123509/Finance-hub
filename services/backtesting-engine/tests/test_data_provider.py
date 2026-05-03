"""Tests for data provider."""
import pytest
import pandas as pd
from datetime import datetime
from src.data.data_provider import DataProvider


@pytest.fixture
def provider():
    """Create data provider instance."""
    return DataProvider()


def test_generate_synthetic_data(provider):
    """Test synthetic data generation."""
    data = provider.get_data("AAPL", "2024-01-01", "2024-12-31")

    assert len(data) > 0
    assert "open" in data.columns
    assert "high" in data.columns
    assert "low" in data.columns
    assert "close" in data.columns
    assert "volume" in data.columns

    # Check OHLC ordering
    for idx, row in data.iterrows():
        assert row["low"] <= row["open"]
        assert row["low"] <= row["close"]
        assert row["high"] >= row["open"]
        assert row["high"] >= row["close"]


def test_data_caching(provider):
    """Test that data is cached correctly."""
    data1 = provider.get_data("AAPL", "2024-01-01", "2024-12-31")
    data2 = provider.get_data("AAPL", "2024-01-01", "2024-12-31")

    # Should return same data
    pd.testing.assert_frame_equal(data1, data2)


def test_different_symbols_different_data(provider):
    """Test that different symbols generate different data."""
    aapl = provider.get_data("AAPL", "2024-01-01", "2024-12-31")
    googl = provider.get_data("GOOGL", "2024-01-01", "2024-12-31")

    # Should have different starting prices and patterns
    assert aapl["close"].iloc[0] != googl["close"].iloc[0]


def test_available_symbols(provider):
    """Test getting available symbols."""
    symbols = provider.get_available_symbols()
    assert len(symbols) > 0
    assert "AAPL" in symbols
    assert "SPY" in symbols


def test_date_range_filtering(provider):
    """Test date range filtering."""
    data = provider.get_data("AAPL", "2024-06-01", "2024-06-30")

    assert data.index[0].date().month == 6
    assert data.index[-1].date().month == 6


def test_clear_cache(provider):
    """Test cache clearing."""
    provider.get_data("AAPL", "2024-01-01", "2024-12-31")
    assert len(provider._cache) > 0

    provider.clear_cache()
    assert len(provider._cache) == 0
