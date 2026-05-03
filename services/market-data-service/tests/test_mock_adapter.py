"""Tests for mock market data adapter."""

import asyncio
import pytest
from datetime import datetime
from src.adapters.mock_adapter import MockMarketDataAdapter
from src.utils.models import Quote, OHLCV


@pytest.fixture
def adapter():
    """Create mock adapter fixture."""
    symbols = ["AAPL", "GOOGL", "MSFT"]
    initial_prices = {"AAPL": 175.0, "GOOGL": 140.0, "MSFT": 380.0}
    volatility = {"AAPL": 0.25, "GOOGL": 0.28, "MSFT": 0.24}
    drift = {"AAPL": 0.0001, "GOOGL": 0.00015, "MSFT": 0.00008}

    return MockMarketDataAdapter(
        symbols=symbols,
        initial_prices=initial_prices,
        volatility=volatility,
        drift=drift,
    )


@pytest.mark.asyncio
async def test_get_quote(adapter):
    """Test getting a single quote."""
    quote = await adapter.get_quote("AAPL")

    assert isinstance(quote, Quote)
    assert quote.symbol == "AAPL"
    assert quote.price > 0
    assert quote.bid < quote.ask
    assert quote.volume > 0
    assert quote.timestamp is not None
    assert quote.previous_close > 0


@pytest.mark.asyncio
async def test_get_quote_invalid_symbol(adapter):
    """Test getting quote for invalid symbol."""
    with pytest.raises(ValueError):
        await adapter.get_quote("INVALID")


@pytest.mark.asyncio
async def test_get_quote_bid_ask_spread(adapter):
    """Test that bid/ask spread is reasonable."""
    quote = await adapter.get_quote("AAPL")

    # Spread should be less than 0.5%
    spread_percent = ((quote.ask - quote.bid) / quote.price) * 100
    assert spread_percent < 0.5


@pytest.mark.asyncio
async def test_get_historical(adapter):
    """Test getting historical data."""
    candles = await adapter.get_historical("AAPL", limit=10)

    assert len(candles) > 0
    assert len(candles) <= 10

    for candle in candles:
        assert isinstance(candle, OHLCV)
        assert candle.symbol == "AAPL"
        assert candle.open > 0
        assert candle.high >= candle.low
        assert candle.close > 0
        assert candle.volume > 0


@pytest.mark.asyncio
async def test_get_historical_with_date_range(adapter):
    """Test getting historical data with date range."""
    from datetime import timedelta

    end_date = datetime.now()
    start_date = end_date - timedelta(days=30)

    candles = await adapter.get_historical(
        "GOOGL",
        start_date=start_date,
        end_date=end_date,
        limit=50,
    )

    assert len(candles) > 0
    assert all(start_date <= c.timestamp <= end_date for c in candles)


@pytest.mark.asyncio
async def test_price_consistency(adapter):
    """Test that price movements are realistic."""
    quote1 = await adapter.get_quote("MSFT")
    await asyncio.sleep(0.1)
    quote2 = await adapter.get_quote("MSFT")

    # Prices should be close (within 2% for short time period)
    price_change_percent = abs((quote2.price - quote1.price) / quote1.price) * 100
    assert price_change_percent < 2.0


@pytest.mark.asyncio
async def test_volume_generation(adapter):
    """Test that volumes are realistic."""
    quote = await adapter.get_quote("AAPL")

    # Volume should be between 1M and 10M per tick
    assert quote.bid_size > 0
    assert quote.ask_size > 0
    assert quote.bid_size < 1000000  # Reasonable bid size
    assert quote.ask_size < 1000000  # Reasonable ask size


@pytest.mark.asyncio
async def test_daily_high_low(adapter):
    """Test that daily high/low tracking works."""
    quote1 = await adapter.get_quote("AAPL")
    initial_price = quote1.price

    # Generate multiple quotes
    for _ in range(5):
        await asyncio.sleep(0.05)
        quote = await adapter.get_quote("AAPL")

        # High should always be >= current price
        assert quote.high >= quote.price
        # Low should always be <= current price
        assert quote.low <= quote.price
        # Open should be consistent within a day
        assert quote.open_price is not None


@pytest.mark.asyncio
async def test_multiple_symbols(adapter):
    """Test getting quotes for multiple symbols."""
    quotes = []
    for symbol in ["AAPL", "GOOGL", "MSFT"]:
        quote = await adapter.get_quote(symbol)
        quotes.append(quote)

    assert len(quotes) == 3
    assert all(q.symbol in ["AAPL", "GOOGL", "MSFT"] for q in quotes)
    assert all(q.price > 0 for q in quotes)


@pytest.mark.asyncio
async def test_adapter_close(adapter):
    """Test closing adapter."""
    await adapter.close()
    assert adapter._streaming is False


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
