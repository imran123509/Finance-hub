"""FastAPI application entry point for Market Data Service."""

import asyncio
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from src.config.settings import Settings
from src.adapters.adapter_factory import AdapterFactory
from src.adapters.base_adapter import BaseMarketDataAdapter
from src.publishers.kafka_publisher import KafkaPublisher
from src.publishers.redis_publisher import RedisPublisher
from src.utils.logger import get_logger
from src.utils.models import Quote, OHLCV, HistoricalRequest, HistoricalResponse, MarketDataStats

logger = get_logger(__name__)

# Global state
settings: Optional[Settings] = None
adapter: Optional[BaseMarketDataAdapter] = None
kafka_publisher: Optional[KafkaPublisher] = None
redis_publisher: Optional[RedisPublisher] = None
streaming_task: Optional[asyncio.Task] = None
start_time: Optional[datetime] = None
published_events = 0


class HealthResponse(BaseModel):
    """Health check response."""
    status: str
    service: str
    version: str
    timestamp: datetime
    uptime_seconds: float


class QuotesListResponse(BaseModel):
    """Response with list of quotes."""
    symbols: List[str]
    count: int
    timestamp: datetime


class ErrorResponse(BaseModel):
    """Error response."""
    error: str
    detail: Optional[str] = None
    timestamp: datetime


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan context manager for FastAPI app.

    Handles startup and shutdown events.
    """
    global settings, adapter, kafka_publisher, redis_publisher, streaming_task, start_time, published_events

    logger.info("Starting Market Data Service")
    start_time = datetime.now()
    published_events = 0

    # Load settings
    settings = Settings()
    logger.info(
        "Loaded settings",
        extra={
            "mode": settings.mode,
            "environment": settings.environment,
            "symbols": settings.mock_symbols,
        }
    )

    # Initialize adapter
    try:
        adapter = AdapterFactory.create_adapter(settings.mode, settings)
        logger.info("Market data adapter initialized", extra={"mode": settings.mode})
    except Exception as e:
        logger.error("Failed to initialize adapter", extra={"error": str(e)})
        raise

    # Initialize Kafka publisher
    try:
        kafka_publisher = KafkaPublisher(
            brokers=settings.get_kafka_brokers_list(),
            topic=settings.kafka_topic,
            producer_timeout=settings.kafka_producer_timeout,
            batch_size=settings.kafka_batch_size,
        )
        await kafka_publisher.connect()
    except Exception as e:
        logger.warning("Kafka publisher connection failed", extra={"error": str(e)})
        kafka_publisher = None

    # Initialize Redis publisher
    try:
        redis_publisher = RedisPublisher(
            redis_url=settings.redis_url,
            max_connections=settings.redis_max_connections,
            socket_keepalive=settings.redis_socket_keepalive,
        )
        await redis_publisher.connect()
    except Exception as e:
        logger.warning("Redis publisher connection failed", extra={"error": str(e)})
        redis_publisher = None

    # Start streaming task
    try:
        streaming_task = asyncio.create_task(start_streaming())
        logger.info("Started streaming task")
    except Exception as e:
        logger.error("Failed to start streaming", extra={"error": str(e)})

    yield

    # Shutdown
    logger.info("Shutting down Market Data Service")

    if streaming_task and not streaming_task.done():
        streaming_task.cancel()
        try:
            await streaming_task
        except asyncio.CancelledError:
            logger.debug("Streaming task cancelled")

    if adapter:
        try:
            await adapter.close()
        except Exception as e:
            logger.error("Error closing adapter", extra={"error": str(e)})

    if kafka_publisher:
        try:
            await kafka_publisher.close()
        except Exception as e:
            logger.error("Error closing Kafka publisher", extra={"error": str(e)})

    if redis_publisher:
        try:
            await redis_publisher.close()
        except Exception as e:
            logger.error("Error closing Redis publisher", extra={"error": str(e)})

    logger.info(
        "Service shutdown complete",
        extra={"events_published": published_events}
    )


async def start_streaming():
    """
    Start the continuous market data streaming loop.

    Continuously streams data from the adapter and publishes to Kafka/Redis.
    """
    global adapter, kafka_publisher, redis_publisher, published_events, settings

    if not adapter or not settings:
        logger.error("Adapter or settings not initialized")
        return

    try:
        logger.info(
            "Starting market data stream",
            extra={"symbols": settings.mock_symbols}
        )

        async for quote in adapter.stream(settings.mock_symbols):
            try:
                # Publish to Kafka
                if kafka_publisher:
                    try:
                        await kafka_publisher.publish_quote(quote)
                    except Exception as e:
                        logger.debug("Kafka publish failed", extra={"error": str(e)})

                # Publish to Redis
                if redis_publisher:
                    try:
                        await redis_publisher.publish_quote(quote)
                    except Exception as e:
                        logger.debug("Redis publish failed", extra={"error": str(e)})

                published_events += 1

            except Exception as e:
                logger.error(
                    "Error in streaming loop",
                    extra={"symbol": quote.symbol, "error": str(e)}
                )
                continue

    except asyncio.CancelledError:
        logger.info("Streaming task cancelled")
    except Exception as e:
        logger.error("Streaming error", extra={"error": str(e)})


# Create FastAPI app
app = FastAPI(
    title="Market Data Service",
    description="Production-grade market data aggregation and streaming service",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    if not start_time:
        raise HTTPException(status_code=503, detail="Service not initialized")

    uptime = (datetime.now() - start_time).total_seconds()

    return HealthResponse(
        status="healthy",
        service="market-data-service",
        version="1.0.0",
        timestamp=datetime.now(),
        uptime_seconds=uptime,
    )


@app.get("/quotes/{symbol}", response_model=Quote)
async def get_quote(symbol: str):
    """
    Get current quote for a symbol.

    Args:
        symbol: Stock symbol (e.g., AAPL, GOOGL)

    Returns:
        Current market quote

    Raises:
        HTTPException: If quote cannot be retrieved
    """
    if not adapter:
        raise HTTPException(status_code=503, detail="Adapter not initialized")

    try:
        quote = await adapter.get_quote(symbol.upper())
        return quote
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("Error getting quote", extra={"symbol": symbol, "error": str(e)})
        raise HTTPException(status_code=500, detail="Failed to retrieve quote")


@app.post("/quotes", response_model=QuotesListResponse)
async def get_quotes(symbols: List[str] = Query(..., description="List of symbols")):
    """
    Get current quotes for multiple symbols.

    Args:
        symbols: List of stock symbols

    Returns:
        List of quotes

    Raises:
        HTTPException: If quotes cannot be retrieved
    """
    if not adapter:
        raise HTTPException(status_code=503, detail="Adapter not initialized")

    if not symbols or len(symbols) == 0:
        raise HTTPException(status_code=400, detail="At least one symbol required")

    if len(symbols) > 100:
        raise HTTPException(status_code=400, detail="Maximum 100 symbols allowed per request")

    try:
        quotes = []
        for symbol in symbols[:100]:
            try:
                quote = await adapter.get_quote(symbol.upper())
                quotes.append(quote)
            except Exception as e:
                logger.warning(
                    "Error getting quote",
                    extra={"symbol": symbol, "error": str(e)}
                )
                continue

        return QuotesListResponse(
            symbols=[q.symbol for q in quotes],
            count=len(quotes),
            timestamp=datetime.now(),
        )

    except Exception as e:
        logger.error("Error getting quotes", extra={"error": str(e)})
        raise HTTPException(status_code=500, detail="Failed to retrieve quotes")


@app.post("/history/{symbol}", response_model=HistoricalResponse)
async def get_historical(
    symbol: str,
    interval: str = Query("1d", description="Time interval"),
    days: Optional[int] = Query(None, description="Number of days to retrieve"),
    limit: Optional[int] = Query(None, description="Maximum records to return"),
):
    """
    Get historical OHLCV data for a symbol.

    Args:
        symbol: Stock symbol
        interval: Time interval (1m, 5m, 15m, 1h, 1d, 1w, 1mo)
        days: Number of days to retrieve
        limit: Maximum number of records

    Returns:
        Historical OHLCV data

    Raises:
        HTTPException: If data cannot be retrieved
    """
    if not adapter:
        raise HTTPException(status_code=503, detail="Adapter not initialized")

    if interval not in ["1m", "5m", "15m", "30m", "1h", "1d", "1w", "1mo"]:
        raise HTTPException(status_code=400, detail="Invalid interval")

    try:
        end_date = datetime.now()
        start_date = None
        if days:
            start_date = end_date - timedelta(days=days)

        candles = await adapter.get_historical(
            symbol.upper(),
            start_date=start_date,
            end_date=end_date,
            interval=interval,
            limit=limit or 252,
        )

        if not candles:
            raise HTTPException(status_code=404, detail="No historical data found")

        return HistoricalResponse(
            symbol=symbol.upper(),
            interval=interval,
            candles=candles,
            count=len(candles),
            start_date=candles[0].timestamp,
            end_date=candles[-1].timestamp,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Error getting historical data",
            extra={"symbol": symbol, "error": str(e)}
        )
        raise HTTPException(status_code=500, detail="Failed to retrieve historical data")


@app.get("/symbols", response_model=List[str])
async def get_symbols():
    """
    Get list of available symbols.

    Returns:
        List of stock symbols being tracked
    """
    if not settings:
        raise HTTPException(status_code=503, detail="Service not initialized")

    return settings.mock_symbols


@app.get("/stats", response_model=MarketDataStats)
async def get_stats():
    """
    Get service statistics.

    Returns:
        Service statistics including uptime and event counts
    """
    global published_events, start_time

    if not start_time:
        raise HTTPException(status_code=503, detail="Service not initialized")

    uptime = (datetime.now() - start_time).total_seconds()

    return MarketDataStats(
        uptime_seconds=uptime,
        streaming_active=streaming_task is not None and not streaming_task.done(),
        symbols_tracked=len(settings.mock_symbols) if settings else 0,
        events_published=published_events,
        kafka_connected=await kafka_publisher.is_connected() if kafka_publisher else False,
        redis_connected=await redis_publisher.is_connected() if redis_publisher else False,
        timestamp=datetime.now(),
    )


@app.get("/latest-quotes")
async def get_latest_quotes():
    """
    Get all latest quotes from cache (Redis).

    Returns:
        Dict of symbol -> quote data
    """
    if not redis_publisher:
        raise HTTPException(status_code=503, detail="Redis not available")

    try:
        quotes = await redis_publisher.get_all_latest_quotes()
        return {
            "quotes": quotes,
            "count": len(quotes),
            "timestamp": datetime.now(),
        }
    except Exception as e:
        logger.error("Error retrieving latest quotes", extra={"error": str(e)})
        raise HTTPException(status_code=500, detail="Failed to retrieve latest quotes")


@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    """Custom HTTP exception handler."""
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(
            error=exc.detail or "An error occurred",
            timestamp=datetime.now(),
        ).model_dump(),
    )


@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    """Custom general exception handler."""
    logger.error("Unhandled exception", extra={"error": str(exc)})
    return JSONResponse(
        status_code=500,
        content=ErrorResponse(
            error="Internal server error",
            detail=str(exc) if settings and settings.environment == "development" else None,
            timestamp=datetime.now(),
        ).model_dump(),
    )


if __name__ == "__main__":
    import uvicorn

    settings = Settings()
    uvicorn.run(
        "src.main:app",
        host=settings.api_host,
        port=settings.api_port,
        workers=settings.api_workers if not settings.reload else 1,
        reload=settings.reload,
        log_level=settings.log_level.lower(),
    )
