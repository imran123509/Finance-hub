"""Tests for adapter factory."""

import pytest
from src.adapters.adapter_factory import AdapterFactory
from src.adapters.mock_adapter import MockMarketDataAdapter
from src.adapters.alphavantage_adapter import AlphaVantageAdapter
from src.config.settings import Settings


def test_create_mock_adapter():
    """Test creating a mock adapter."""
    settings = Settings(mode="mock")
    adapter = AdapterFactory.create_adapter("mock", settings)

    assert isinstance(adapter, MockMarketDataAdapter)
    assert adapter.symbols == settings.mock_symbols


def test_create_alphavantage_adapter_no_key():
    """Test creating Alpha Vantage adapter without API key raises error."""
    settings = Settings(mode="alphavantage", alpha_vantage_api_key="")

    with pytest.raises(ValueError, match="Alpha Vantage API key required"):
        AdapterFactory.create_adapter("alphavantage", settings)


def test_create_alphavantage_adapter_with_key():
    """Test creating Alpha Vantage adapter with API key."""
    settings = Settings(
        mode="alphavantage",
        alpha_vantage_api_key="test-key-123",
    )
    adapter = AdapterFactory.create_adapter("alphavantage", settings)

    assert isinstance(adapter, AlphaVantageAdapter)
    assert adapter.api_key == "test-key-123"


def test_create_live_adapter_fallback():
    """Test that live mode falls back to mock."""
    settings = Settings(mode="live")
    adapter = AdapterFactory.create_adapter("live", settings)

    # Should fall back to mock adapter
    assert isinstance(adapter, MockMarketDataAdapter)


def test_invalid_adapter_mode():
    """Test that invalid adapter mode raises error."""
    settings = Settings(mode="invalid")

    with pytest.raises(ValueError, match="Unsupported adapter mode"):
        AdapterFactory.create_adapter("invalid", settings)


def test_case_insensitive_mode():
    """Test that adapter mode is case insensitive."""
    settings = Settings(mode="mock")

    adapter1 = AdapterFactory.create_adapter("MOCK", settings)
    adapter2 = AdapterFactory.create_adapter("Mock", settings)

    assert isinstance(adapter1, MockMarketDataAdapter)
    assert isinstance(adapter2, MockMarketDataAdapter)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
