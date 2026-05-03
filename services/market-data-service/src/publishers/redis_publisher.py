"""Redis publisher for real-time market data pub/sub."""

import json
from typing import Optional

# Try to import redis, but gracefully handle if not available
try:
    import redis.asyncio as redis
    HAS_REDIS = True
except ImportError:
    HAS_REDIS = False
    redis = None

from src.utils.logger import get_logger
from src.utils.models import Quote

logger = get_logger(__name__)


class RedisPublisher:
    """Publishes market data to Redis pub/sub channels."""

    def __init__(
        self,
        redis_url: str = "redis://localhost:6379/0",
        max_connections: int = 10,
        socket_keepalive: bool = True,
    ):
        """
        Initialize Redis publisher.

        Args:
            redis_url: Redis connection URL
            max_connections: Max connection pool size
            socket_keepalive: Enable socket keepalive
        """
        self.redis_url = redis_url
        self.max_connections = max_connections
        self.socket_keepalive = socket_keepalive
        self.client: Optional[redis.Redis] = None
        self._event_count = 0

        logger.info(
            "Initialized Redis publisher",
            extra={"redis_url": redis_url}
        )

    async def connect(self) -> None:
        """
        Connect to Redis.

        Raises:
            Exception: If connection fails
        """
        if not HAS_REDIS:
            logger.warning("redis not available, running in mock mode")
            return

        try:
            self.client = await redis.from_url(
                self.redis_url,
                max_connections=self.max_connections,
                socket_keepalive=self.socket_keepalive,
                decode_responses=True,
            )

            # Test connection
            await self.client.ping()
            logger.info("Connected to Redis")

        except Exception as e:
            logger.error("Failed to connect to Redis", extra={"error": str(e)})
            raise

    async def publish_quote(self, quote: Quote) -> None:
        """
        Publish a quote to Redis pub/sub.

        Publishes to channel "market:{symbol}" and generic "market:quotes" channel.

        Args:
            quote: Quote to publish

        Raises:
            Exception: If publishing fails
        """
        if not HAS_REDIS:
            # Mock mode - just increment count
            self._event_count += 1
            return

        if not self.client:
            # In mock mode, just return without error
            if not HAS_REDIS:
                return
            raise RuntimeError("Redis client not connected")

        try:
            # Serialize quote to JSON
            message = quote.model_dump_json()

            # Publish to symbol-specific channel
            await self.client.publish(f"market:{quote.symbol}", message)

            # Also publish to generic quotes channel
            await self.client.publish("market:quotes", message)

            # Update latest quote in Redis hash for quick retrieval
            await self.client.hset(
                "market:latest",
                quote.symbol,
                message,
            )

            # Set TTL on the latest quote (expires after 1 hour)
            await self.client.expire(f"market:{quote.symbol}:latest", 3600)

            self._event_count += 1

            if self._event_count % 100 == 0:
                logger.debug(
                    "Published quotes to Redis",
                    extra={"count": self._event_count}
                )

        except Exception as e:
            logger.error(
                "Error publishing to Redis",
                extra={"symbol": quote.symbol, "error": str(e)}
            )
            raise

    async def get_latest_quote(self, symbol: str) -> Optional[dict]:
        """
        Get the latest quote for a symbol from Redis.

        Args:
            symbol: Stock symbol

        Returns:
            Quote dict or None if not found
        """
        if not self.client:
            return None

        try:
            data = await self.client.hget("market:latest", symbol)
            if data:
                return json.loads(data)
            return None
        except Exception as e:
            logger.error(
                "Error retrieving latest quote from Redis",
                extra={"symbol": symbol, "error": str(e)}
            )
            return None

    async def get_all_latest_quotes(self) -> dict:
        """
        Get all latest quotes from Redis.

        Returns:
            Dict of symbol -> Quote data
        """
        if not self.client:
            return {}

        try:
            all_data = await self.client.hgetall("market:latest")
            quotes = {}
            for symbol, data in all_data.items():
                quotes[symbol] = json.loads(data)
            return quotes
        except Exception as e:
            logger.error(
                "Error retrieving latest quotes from Redis",
                extra={"error": str(e)}
            )
            return {}

    async def close(self) -> None:
        """
        Close the Redis connection.
        """
        if self.client:
            try:
                await self.client.close()
                logger.info(
                    "Closed Redis publisher",
                    extra={"events_published": self._event_count}
                )
            except Exception as e:
                logger.error("Error closing Redis connection", extra={"error": str(e)})

    async def is_connected(self) -> bool:
        """Check if client is connected."""
        if not self.client:
            return False
        try:
            await self.client.ping()
            return True
        except Exception:
            return False

    def get_stats(self) -> dict:
        """Get publisher statistics."""
        return {
            "events_published": self._event_count,
            "connected": self.client is not None,
        }
