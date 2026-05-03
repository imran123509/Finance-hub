"""Pydantic data models for market data."""

from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class Quote(BaseModel):
    """Current market quote for a symbol."""

    model_config = ConfigDict(from_attributes=True)

    symbol: str = Field(description="Stock symbol")
    price: float = Field(description="Current price")
    bid: float = Field(description="Best bid price")
    ask: float = Field(description="Best ask price")
    bid_size: int = Field(description="Bid size in shares")
    ask_size: int = Field(description="Ask size in shares")
    volume: int = Field(description="Trading volume")
    timestamp: datetime = Field(description="Quote timestamp")
    previous_close: Optional[float] = Field(default=None, description="Previous close price")
    open_price: Optional[float] = Field(default=None, description="Today's open price")
    high: Optional[float] = Field(default=None, description="Today's high")
    low: Optional[float] = Field(default=None, description="Today's low")
    change: Optional[float] = Field(default=None, description="Price change from previous close")
    change_percent: Optional[float] = Field(default=None, description="Percentage change from previous close")


class OHLCV(BaseModel):
    """OHLCV (Open, High, Low, Close, Volume) candle data."""

    model_config = ConfigDict(from_attributes=True)

    timestamp: datetime = Field(description="Candle timestamp")
    open: float = Field(description="Open price")
    high: float = Field(description="High price")
    low: float = Field(description="Low price")
    close: float = Field(description="Close price")
    volume: int = Field(description="Trading volume")
    symbol: str = Field(description="Stock symbol")


class MarketDataEvent(BaseModel):
    """Market data event for streaming/publishing."""

    model_config = ConfigDict(from_attributes=True)

    event_id: str = Field(description="Unique event identifier")
    event_type: str = Field(description="Type of event (quote, ohlcv, trade)")
    symbol: str = Field(description="Stock symbol")
    timestamp: datetime = Field(description="Event timestamp")
    data: dict = Field(description="Event data (varies by type)")
    source: str = Field(description="Data source (mock, alphavantage, live)")


class HistoricalRequest(BaseModel):
    """Request for historical data."""

    symbol: str = Field(description="Stock symbol")
    start_date: Optional[datetime] = Field(default=None, description="Start date (ISO format)")
    end_date: Optional[datetime] = Field(default=None, description="End date (ISO format)")
    interval: str = Field(default="1d", description="Interval (1m, 5m, 15m, 1d, 1w, 1mo)")
    limit: Optional[int] = Field(default=100, description="Maximum number of records to return")


class HistoricalResponse(BaseModel):
    """Response with historical data."""

    model_config = ConfigDict(from_attributes=True)

    symbol: str = Field(description="Stock symbol")
    interval: str = Field(description="Data interval")
    candles: List[OHLCV] = Field(description="List of OHLCV candles")
    count: int = Field(description="Number of candles")
    start_date: datetime = Field(description="First candle timestamp")
    end_date: datetime = Field(description="Last candle timestamp")


class MarketDataStats(BaseModel):
    """Statistics about market data service."""

    uptime_seconds: float = Field(description="Service uptime in seconds")
    streaming_active: bool = Field(description="Is data streaming active")
    symbols_tracked: int = Field(description="Number of symbols being tracked")
    events_published: int = Field(description="Total events published")
    kafka_connected: bool = Field(description="Is Kafka producer connected")
    redis_connected: bool = Field(description="Is Redis connected")
    timestamp: datetime = Field(description="Stats timestamp")
