"""Kafka publisher for market data events."""

import json
import uuid
from datetime import datetime
from typing import List, Optional

# Try to import aiokafka, but gracefully handle if not available
try:
    from aiokafka import AIOKafkaProducer
    HAS_AIOKAFKA = True
except ImportError:
    HAS_AIOKAFKA = False
    class AIOKafkaProducer:  # Mock
        pass

from src.utils.logger import get_logger
from src.utils.models import Quote, MarketDataEvent

logger = get_logger(__name__)


class KafkaPublisher:
    """Publishes market data events to Kafka."""

    def __init__(
        self,
        brokers: List[str],
        topic: str = "market-data",
        producer_timeout: int = 10,
        batch_size: int = 16384,
    ):
        """
        Initialize Kafka publisher.

        Args:
            brokers: List of Kafka broker addresses
            topic: Kafka topic name
            producer_timeout: Producer timeout in seconds
            batch_size: Batch size in bytes
        """
        self.brokers = brokers
        self.topic = topic
        self.producer_timeout = producer_timeout
        self.batch_size = batch_size
        self.producer: Optional[AIOKafkaProducer] = None
        self._event_count = 0

        logger.info(
            "Initialized Kafka publisher",
            extra={
                "brokers": brokers,
                "topic": topic,
                "batch_size": batch_size,
            }
        )

    async def connect(self) -> None:
        """
        Connect to Kafka broker.

        Raises:
            Exception: If connection fails
        """
        if not HAS_AIOKAFKA:
            logger.warning("aiokafka not available, running in mock mode")
            return

        try:
            self.producer = AIOKafkaProducer(
                bootstrap_servers=self.brokers,
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
                request_timeout_ms=self.producer_timeout * 1000,
                batch_size=self.batch_size,
            )
            await self.producer.start()
            logger.info("Connected to Kafka broker")
        except Exception as e:
            logger.error("Failed to connect to Kafka", extra={"error": str(e)})
            raise

    async def publish_quote(self, quote: Quote) -> None:
        """
        Publish a quote to Kafka.

        Args:
            quote: Quote to publish

        Raises:
            Exception: If publishing fails
        """
        if not HAS_AIOKAFKA:
            # Mock mode - just increment count
            self._event_count += 1
            return

        if not self.producer:
            # In mock mode, just return without error
            if not HAS_AIOKAFKA:
                return
            raise RuntimeError("Kafka producer not connected")

        try:
            event = MarketDataEvent(
                event_id=str(uuid.uuid4()),
                event_type="quote",
                symbol=quote.symbol,
                timestamp=quote.timestamp,
                data=quote.model_dump(),
                source="market-data-service",
            )

            await self.producer.send_and_wait(
                self.topic,
                value=event.model_dump(),
                key=quote.symbol.encode("utf-8"),
            )

            self._event_count += 1

            if self._event_count % 100 == 0:
                logger.debug(
                    "Published events to Kafka",
                    extra={"count": self._event_count}
                )

        except Exception as e:
            logger.error(
                "Error publishing to Kafka",
                extra={"symbol": quote.symbol, "error": str(e)}
            )
            raise

    async def publish_event(self, event: MarketDataEvent) -> None:
        """
        Publish a market data event to Kafka.

        Args:
            event: MarketDataEvent to publish

        Raises:
            Exception: If publishing fails
        """
        if not self.producer:
            raise RuntimeError("Kafka producer not connected")

        try:
            await self.producer.send_and_wait(
                self.topic,
                value=event.model_dump(),
                key=event.symbol.encode("utf-8"),
            )
            self._event_count += 1

        except Exception as e:
            logger.error(
                "Error publishing event to Kafka",
                extra={"symbol": event.symbol, "error": str(e)}
            )
            raise

    async def close(self) -> None:
        """
        Close the Kafka producer.
        """
        if self.producer:
            try:
                await self.producer.stop()
                logger.info(
                    "Closed Kafka producer",
                    extra={"events_published": self._event_count}
                )
            except Exception as e:
                logger.error("Error closing Kafka producer", extra={"error": str(e)})

    async def is_connected(self) -> bool:
        """Check if producer is connected."""
        return self.producer is not None and hasattr(self.producer, "_closed")

    def get_stats(self) -> dict:
        """Get publisher statistics."""
        return {
            "events_published": self._event_count,
            "connected": self.producer is not None,
        }
