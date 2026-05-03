"""
Execution Engine
Async execution of trades, risk checks, and order routing
"""

import asyncio
import json
import uuid
from datetime import datetime
from typing import Dict, Optional
import aiohttp

# Try to import redis
try:
    import redis.asyncio as redis
    HAS_REDIS = True
except ImportError:
    HAS_REDIS = False
    redis = None

# Try to import aiokafka
try:
    from aiokafka import AIOKafkaConsumer, AIOKafkaProducer
    HAS_AIOKAFKA = True
except ImportError:
    HAS_AIOKAFKA = False
    AIOKafkaConsumer = None
    AIOKafkaProducer = None

from src.config.settings import settings
from src.utils.logger import get_logger
from src.utils.models import TradeOrder, OrderStatus, OrderType
from src.strategies.strategy_manager import StrategyManager
from src.risk.risk_manager import RiskManager

logger = get_logger(__name__)


class ExecutionEngine:
    """Async execution engine for trading"""

    def __init__(self):
        """Initialize execution engine"""
        self.strategy_manager = StrategyManager()
        self.risk_manager = RiskManager()

        self.kafka_consumer: Optional[AIOKafkaConsumer] = None
        self.kafka_producer: Optional[AIOKafkaProducer] = None
        self.redis_client: Optional[redis.Redis] = None

        self._running = False
        self._account_equity = 1000000.0

    async def initialize(self) -> None:
        """Initialize connections"""
        try:
            # Connect to Redis if available
            if HAS_REDIS:
                try:
                    self.redis_client = await redis.from_url(
                        f"redis://{settings.redis.host}:{settings.redis.port}",
                        db=settings.redis.db,
                        decode_responses=True,
                    )

                    # Test Redis connection
                    await self.redis_client.ping()
                    logger.info("Redis connected successfully")
                except Exception as e:
                    logger.warning(f"Failed to connect to Redis: {e}")
                    self.redis_client = None
            else:
                logger.warning("redis not available, running in mock mode")

            # Initialize Kafka consumer if available
            if HAS_AIOKAFKA:
                try:
                    self.kafka_consumer = AIOKafkaConsumer(
                        settings.kafka.market_data_topic,
                        bootstrap_servers=settings.kafka.bootstrap_servers,
                        group_id=settings.kafka.group_id,
                        auto_offset_reset="latest",
                        value_deserializer=lambda m: json.loads(m.decode("utf-8")),
                    )
                    await self.kafka_consumer.start()
                    logger.info(f"Kafka consumer connected to {settings.kafka.market_data_topic}")
                except Exception as e:
                    logger.warning(f"Failed to initialize Kafka consumer: {e}")
                    self.kafka_consumer = None

                # Initialize Kafka producer
                try:
                    self.kafka_producer = AIOKafkaProducer(
                        bootstrap_servers=settings.kafka.bootstrap_servers,
                        value_serializer=lambda v: json.dumps(v).encode("utf-8"),
                    )
                    await self.kafka_producer.start()
                    logger.info("Kafka producer initialized")
                except Exception as e:
                    logger.warning(f"Failed to initialize Kafka producer: {e}")
                    self.kafka_producer = None
            else:
                logger.warning("aiokafka not available, running in mock mode")

            self._running = True

        except Exception as e:
            logger.error(f"Failed to initialize execution engine: {e}", exc_info=True)
            raise

    async def shutdown(self) -> None:
        """Shutdown execution engine"""
        self._running = False

        if self.kafka_consumer:
            await self.kafka_consumer.stop()
        if self.kafka_producer:
            await self.kafka_producer.stop()
        if self.redis_client:
            await self.redis_client.close()

        logger.info("Execution engine shutdown complete")

    async def start(self) -> None:
        """Start execution engine"""
        if not self._running:
            await self.initialize()

        logger.info("Execution engine starting")

        # If Kafka is not available, run a mock loop
        if not self.kafka_consumer:
            logger.warning("Kafka consumer not available, running mock loop")
            try:
                while self._running:
                    await asyncio.sleep(5)
                    # In mock mode, just keep the engine running
            except asyncio.CancelledError:
                logger.info("Mock loop cancelled")
            return

        try:
            async for message in self.kafka_consumer:
                if not self._running:
                    break

                try:
                    market_data = message.value

                    # Route to strategies
                    await self.strategy_manager.route_market_data(market_data)

                    # Update position tracker with current price
                    symbol = market_data.get("symbol")
                    price = market_data.get("price")

                    if symbol and price:
                        self.risk_manager.position_tracker.update_market_price(symbol, price)

                        # Check for stop loss/take profit
                        stopped_out = self.risk_manager.position_tracker.check_stop_loss(symbol)
                        for strategy_id, _ in stopped_out:
                            logger.info(f"Stop loss hit for {strategy_id}:{symbol}")

                        take_profits = self.risk_manager.position_tracker.check_take_profit(
                            symbol
                        )
                        for strategy_id, _ in take_profits:
                            logger.info(f"Take profit hit for {strategy_id}:{symbol}")

                except Exception as e:
                    logger.error(f"Error processing market data: {e}", exc_info=True)

        except Exception as e:
            logger.error(f"Execution engine error: {e}", exc_info=True)
        finally:
            await self.shutdown()

    async def execute_signal(self, signal_data: Dict) -> Optional[TradeOrder]:
        """
        Execute a trading signal

        Args:
            signal_data: Signal to execute

        Returns:
            Executed trade order or None
        """
        strategy_id = signal_data.get("strategy_id")
        symbol = signal_data.get("symbol")
        quantity = signal_data.get("quantity", 0)
        price = signal_data.get("price", 0)

        # Pre-trade risk checks
        approved, reason = self.risk_manager.check_pre_trade_risk(
            self._account_equity,
            symbol,
            quantity,
            price,
        )

        if not approved:
            logger.warning(f"Trade rejected: {reason}")
            return None

        # Create order
        order_id = f"ORD-{uuid.uuid4().hex[:8]}"
        trade_order = TradeOrder(
            order_id=order_id,
            strategy_id=strategy_id,
            symbol=symbol,
            quantity=quantity,
            price=price,
            order_type=OrderType.MARKET,
            timestamp=datetime.utcnow(),
        )

        # Send to OMS
        try:
            success = await self._send_to_oms(trade_order)

            if success:
                trade_order.status = OrderStatus.ACCEPTED
                logger.info(f"Order {order_id} sent to OMS")

                # Publish to Kafka and Redis
                await self._publish_trade_event(trade_order)

                return trade_order
            else:
                trade_order.status = OrderStatus.REJECTED
                logger.error(f"OMS rejected order {order_id}")
                return None

        except Exception as e:
            logger.error(f"Failed to execute order {order_id}: {e}", exc_info=True)
            trade_order.status = OrderStatus.REJECTED
            return None

    async def _send_to_oms(self, order: TradeOrder) -> bool:
        """
        Send order to Order Management System

        Args:
            order: Trade order

        Returns:
            Success flag
        """
        try:
            order_data = order.model_dump()

            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{settings.oms.url}/orders",
                    json=order_data,
                    timeout=aiohttp.ClientTimeout(total=settings.oms.timeout),
                ) as response:
                    if response.status == 200 or response.status == 201:
                        logger.info(f"Order {order.order_id} accepted by OMS")
                        return True
                    else:
                        logger.error(
                            f"OMS returned status {response.status}: {await response.text()}"
                        )
                        return False

        except asyncio.TimeoutError:
            logger.error(f"Timeout sending order {order.order_id} to OMS")
            return False
        except Exception as e:
            logger.error(f"Error sending order to OMS: {e}", exc_info=True)
            return False

    async def _publish_trade_event(self, order: TradeOrder) -> None:
        """
        Publish trade event to Kafka and Redis

        Args:
            order: Trade order
        """
        event_data = {
            "order_id": order.order_id,
            "strategy_id": order.strategy_id,
            "symbol": order.symbol,
            "quantity": order.quantity,
            "price": order.price,
            "status": order.status,
            "timestamp": order.timestamp.isoformat(),
        }

        # Publish to Kafka
        if self.kafka_producer:
            try:
                await self.kafka_producer.send_and_wait(
                    settings.kafka.trades_topic,
                    value=event_data,
                )
            except Exception as e:
                logger.error(f"Failed to publish to Kafka: {e}")

        # Publish to Redis
        if self.redis_client:
            try:
                await self.redis_client.lpush(
                    f"trades:{order.strategy_id}",
                    json.dumps(event_data),
                )
                await self.redis_client.ltrim(
                    f"trades:{order.strategy_id}",
                    0,
                    999,  # Keep last 1000 trades
                )

                # Set expiry
                await self.redis_client.expire(
                    f"trades:{order.strategy_id}",
                    86400,  # 24 hours
                )

            except Exception as e:
                logger.error(f"Failed to publish to Redis: {e}")

    async def get_health_status(self) -> Dict:
        """
        Get health status of execution engine

        Returns:
            Health status
        """
        kafka_ok = self.kafka_consumer is not None
        redis_ok = False
        oms_ok = False

        # Test Redis
        if self.redis_client:
            try:
                await self.redis_client.ping()
                redis_ok = True
            except Exception:
                redis_ok = False

        # Test OMS
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(
                    f"{settings.oms.url}/health",
                    timeout=aiohttp.ClientTimeout(total=5),
                ) as response:
                    oms_ok = response.status == 200
        except Exception:
            oms_ok = False

        status = "healthy" if all([kafka_ok, redis_ok, oms_ok]) else "degraded"

        return {
            "status": status,
            "kafka_connected": kafka_ok,
            "redis_connected": redis_ok,
            "oms_reachable": oms_ok,
            "timestamp": datetime.utcnow().isoformat(),
        }
