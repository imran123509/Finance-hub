"""Tests for Pydantic models."""

import pytest
from datetime import datetime
from pydantic import ValidationError
from src.utils.models import Quote, OHLCV, MarketDataEvent, HistoricalResponse


def test_quote_model():
    """Test Quote model creation."""
    quote = Quote(
        symbol="AAPL",
        price=175.50,
        bid=175.49,
        ask=175.51,
        bid_size=50000,
        ask_size=50000,
        volume=1000000,
        timestamp=datetime.now(),
        previous_close=174.50,
        open_price=174.75,
        high=176.00,
        low=174.50,
        change=1.00,
        change_percent=0.57,
    )

    assert quote.symbol == "AAPL"
    assert quote.price == 175.50
    assert quote.bid < quote.ask


def test_quote_validation():
    """Test Quote model validation."""
    with pytest.raises(ValidationError):
        Quote(
            symbol="AAPL",
            price="invalid",  # Should be float
            bid=175.49,
            ask=175.51,
            bid_size=50000,
            ask_size=50000,
            volume=1000000,
            timestamp=datetime.now(),
        )


def test_ohlcv_model():
    """Test OHLCV model creation."""
    now = datetime.now()
    ohlcv = OHLCV(
        timestamp=now,
        open=175.00,
        high=176.50,
        low=174.50,
        close=175.50,
        volume=2000000,
        symbol="AAPL",
    )

    assert ohlcv.symbol == "AAPL"
    assert ohlcv.high >= ohlcv.low
    assert ohlcv.volume > 0


def test_ohlcv_validation():
    """Test OHLCV model validation."""
    with pytest.raises(ValidationError):
        OHLCV(
            timestamp="invalid",  # Should be datetime
            open=175.00,
            high=176.50,
            low=174.50,
            close=175.50,
            volume=2000000,
            symbol="AAPL",
        )


def test_market_data_event_model():
    """Test MarketDataEvent model creation."""
    event = MarketDataEvent(
        event_id="evt-123",
        event_type="quote",
        symbol="AAPL",
        timestamp=datetime.now(),
        data={"price": 175.50, "volume": 1000000},
        source="mock",
    )

    assert event.event_type == "quote"
    assert event.symbol == "AAPL"
    assert event.source == "mock"


def test_historical_response_model():
    """Test HistoricalResponse model creation."""
    now = datetime.now()
    candles = [
        OHLCV(
            timestamp=now,
            open=175.00,
            high=176.50,
            low=174.50,
            close=175.50,
            volume=2000000,
            symbol="AAPL",
        )
    ]

    response = HistoricalResponse(
        symbol="AAPL",
        interval="1d",
        candles=candles,
        count=1,
        start_date=now,
        end_date=now,
    )

    assert response.symbol == "AAPL"
    assert response.count == 1
    assert len(response.candles) == 1


def test_quote_serialization():
    """Test Quote model JSON serialization."""
    quote = Quote(
        symbol="AAPL",
        price=175.50,
        bid=175.49,
        ask=175.51,
        bid_size=50000,
        ask_size=50000,
        volume=1000000,
        timestamp=datetime.now(),
        previous_close=174.50,
    )

    json_str = quote.model_dump_json()
    assert "AAPL" in json_str
    assert "175.50" in json_str


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
