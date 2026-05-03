"""Mock market data adapter generating realistic OHLCV data."""

import asyncio
import numpy as np
from typing import List, Optional, AsyncIterator, Dict
from datetime import datetime, timedelta, time
from src.adapters.base_adapter import BaseMarketDataAdapter
from src.utils.models import Quote, OHLCV
from src.utils.logger import get_logger

logger = get_logger(__name__)


class MockMarketDataAdapter(BaseMarketDataAdapter):
    """
    Mock adapter that generates realistic market data using geometric Brownian motion.

    Features:
    - Realistic price movements using GBM with drift and volatility
    - Market hours awareness (9:30 AM - 4:00 PM EST)
    - Realistic bid/ask spreads
    - Volume simulation with intraday patterns
    - Correlation between symbols
    """

    def __init__(
        self,
        symbols: List[str],
        initial_prices: Dict[str, float],
        volatility: Dict[str, float],
        drift: Dict[str, float],
        market_open_hour: int = 9,
        market_open_minute: int = 30,
        market_close_hour: int = 16,
        market_close_minute: int = 0,
    ):
        """
        Initialize mock adapter.

        Args:
            symbols: List of symbols to simulate
            initial_prices: Dict of symbol -> initial price
            volatility: Dict of symbol -> annualized volatility
            drift: Dict of symbol -> daily drift
            market_open_hour: Market opening hour (24-hour format)
            market_open_minute: Market opening minute
            market_close_hour: Market closing hour
            market_close_minute: Market closing minute
        """
        self.symbols = symbols
        self.initial_prices = initial_prices
        self.volatility = volatility
        self.drift = drift
        self.market_open_hour = market_open_hour
        self.market_open_minute = market_open_minute
        self.market_close_hour = market_close_hour
        self.market_close_minute = market_close_minute

        # Current state for each symbol
        self.current_prices: Dict[str, float] = initial_prices.copy()
        self.previous_closes: Dict[str, float] = initial_prices.copy()
        self.daily_opens: Dict[str, float] = initial_prices.copy()
        self.daily_highs: Dict[str, float] = initial_prices.copy()
        self.daily_lows: Dict[str, float] = initial_prices.copy()
        self.daily_volumes: Dict[str, int] = {s: 0 for s in symbols}

        # For historical data
        self.historical_data: Dict[str, List[OHLCV]] = {s: [] for s in symbols}

        # Market state
        self._streaming = False
        self._last_reset_date = datetime.now().date()

        # Correlation matrix for realistic movements
        np.random.seed(42)
        self._market_factor = 0.0  # Common market movement
        self._symbol_factors = {s: 0.0 for s in symbols}  # Individual factors

        logger.info(
            "Initialized mock adapter",
            extra={
                "symbols": symbols,
                "initial_prices": initial_prices,
            }
        )

    def _is_market_hours(self, dt: Optional[datetime] = None) -> bool:
        """Check if current time is during market hours."""
        if dt is None:
            dt = datetime.now()

        # Only trade Monday-Friday
        if dt.weekday() >= 5:  # Saturday = 5, Sunday = 6
            return False

        market_open = time(self.market_open_hour, self.market_open_minute)
        market_close = time(self.market_close_hour, self.market_close_minute)
        current_time = dt.time()

        return market_open <= current_time < market_close

    def _reset_daily_state(self):
        """Reset daily state at market open."""
        today = datetime.now().date()
        if today != self._last_reset_date:
            # Move previous close to today's values
            for symbol in self.symbols:
                self.previous_closes[symbol] = self.current_prices[symbol]
                self.daily_opens[symbol] = self.current_prices[symbol]
                self.daily_highs[symbol] = self.current_prices[symbol]
                self.daily_lows[symbol] = self.current_prices[symbol]
                self.daily_volumes[symbol] = 0

            self._last_reset_date = today
            logger.debug("Reset daily state", extra={"date": str(today)})

    def _generate_price_movement(self, symbol: str) -> float:
        """
        Generate realistic price movement using geometric Brownian motion.

        dS = μ*S*dt + σ*S*dW

        Args:
            symbol: Stock symbol

        Returns:
            New price for the symbol
        """
        current_price = self.current_prices[symbol]
        volatility = self.volatility.get(symbol, 0.25)
        drift = self.drift.get(symbol, 0.0001)

        # Time step (1 second in trading terms)
        dt = 1.0 / (252.0 * 6.5 * 3600.0)  # 252 trading days, 6.5 hours per day

        # Generate correlated random numbers
        # Market factor affects all stocks
        self._market_factor = np.random.normal(0, np.sqrt(dt)) * 0.3
        symbol_factor = np.random.normal(0, np.sqrt(dt))

        # Combined movement
        dW = 0.7 * self._market_factor + 0.3 * symbol_factor

        # Geometric Brownian motion
        log_return = (drift - 0.5 * volatility ** 2) * dt + volatility * dW
        new_price = current_price * np.exp(log_return)

        # Realistic bounds (prevent extreme moves)
        min_price = current_price * 0.98
        max_price = current_price * 1.02
        new_price = np.clip(new_price, min_price, max_price)

        return float(new_price)

    def _generate_volume(self, symbol: str, hour: int) -> int:
        """
        Generate realistic trading volume with intraday pattern.

        Volume is higher at open and close, lower mid-day.
        """
        base_volume = 1000000  # 1M shares base
        symbol_factor = len(symbol) * 100000  # Vary by symbol

        # Intraday volume pattern (U-shaped)
        if hour < 11:  # Morning (9:30 - 11:00)
            hour_factor = 1.2
        elif hour < 14:  # Mid-day (11:00 - 14:00)
            hour_factor = 0.8
        else:  # Afternoon (14:00 - 16:00)
            hour_factor = 1.3

        volume = int((base_volume + symbol_factor) * hour_factor * np.random.uniform(0.9, 1.1))
        return volume

    async def get_quote(self, symbol: str) -> Quote:
        """
        Get current quote for a symbol.

        Returns realistic current market data with bid/ask spread.
        """
        if symbol not in self.symbols:
            raise ValueError(f"Symbol {symbol} not supported in mock adapter")

        self._reset_daily_state()
        now = datetime.now()

        # Generate current price
        price = self._generate_price_movement(symbol)
        self.current_prices[symbol] = price

        # Update daily highs/lows
        self.daily_highs[symbol] = max(self.daily_highs[symbol], price)
        self.daily_lows[symbol] = min(self.daily_lows[symbol], price)

        # Generate realistic bid/ask spread (0.01 to 0.05 for most stocks)
        spread = max(0.01, price * 0.0002)  # 0.02% spread
        bid = price - spread / 2
        ask = price + spread / 2

        # Volume for this tick
        volume = self._generate_volume(symbol, now.hour)
        self.daily_volumes[symbol] += volume

        # Calculate changes
        previous_close = self.previous_closes[symbol]
        change = price - previous_close
        change_percent = (change / previous_close) * 100 if previous_close else 0

        quote = Quote(
            symbol=symbol,
            price=round(price, 2),
            bid=round(bid, 2),
            ask=round(ask, 2),
            bid_size=int(np.random.randint(10000, 100000)),
            ask_size=int(np.random.randint(10000, 100000)),
            volume=self.daily_volumes[symbol],
            timestamp=now,
            previous_close=round(previous_close, 2),
            open_price=round(self.daily_opens[symbol], 2),
            high=round(self.daily_highs[symbol], 2),
            low=round(self.daily_lows[symbol], 2),
            change=round(change, 2),
            change_percent=round(change_percent, 4),
        )

        return quote

    async def get_historical(
        self,
        symbol: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        interval: str = "1d",
        limit: Optional[int] = None,
    ) -> List[OHLCV]:
        """
        Generate historical OHLCV data.

        For mock adapter, generates synthetic historical data.
        """
        if symbol not in self.symbols:
            raise ValueError(f"Symbol {symbol} not supported in mock adapter")

        if limit is None:
            limit = 252  # 1 year of trading days

        candles = []
        current_price = self.initial_prices[symbol]

        # Generate historical data going backward
        current_date = end_date or datetime.now().replace(hour=16, minute=0, second=0, microsecond=0)
        if start_date is None:
            start_date = current_date - timedelta(days=limit)

        while current_date >= start_date and len(candles) < limit:
            # Skip weekends
            if current_date.weekday() < 5:
                # Generate OHLCV for this day
                open_price = current_price
                volatility = self.volatility.get(symbol, 0.25)
                daily_return = np.random.normal(self.drift.get(symbol, 0.0001), volatility / np.sqrt(252))
                close_price = current_price * (1 + daily_return)

                high_price = max(open_price, close_price) * (1 + abs(np.random.normal(0, volatility / np.sqrt(252))))
                low_price = min(open_price, close_price) * (1 - abs(np.random.normal(0, volatility / np.sqrt(252))))

                volume = int(np.random.normal(2000000, 500000))

                candle = OHLCV(
                    timestamp=current_date,
                    open=round(open_price, 2),
                    high=round(high_price, 2),
                    low=round(low_price, 2),
                    close=round(close_price, 2),
                    volume=max(1000000, volume),
                    symbol=symbol,
                )

                candles.append(candle)
                current_price = close_price

            current_date -= timedelta(days=1)

        candles.reverse()  # Return in chronological order
        return candles

    async def stream(self, symbols: List[str]) -> AsyncIterator[Quote]:
        """
        Stream quotes for multiple symbols.

        Yields quotes in a continuous loop while market is open.
        """
        self._streaming = True
        logger.info("Starting mock data stream", extra={"symbols": symbols})

        try:
            while self._streaming:
                # Only stream during market hours
                if self._is_market_hours():
                    for symbol in symbols:
                        if symbol in self.symbols:
                            try:
                                quote = await self.get_quote(symbol)
                                yield quote
                            except Exception as e:
                                logger.error(
                                    "Error generating quote",
                                    extra={"symbol": symbol, "error": str(e)}
                                )
                else:
                    # Market is closed, wait before checking again
                    await asyncio.sleep(5)
                    continue

                # Add small delay between quotes
                await asyncio.sleep(0.01)

        except asyncio.CancelledError:
            logger.info("Mock stream cancelled")
            raise
        except Exception as e:
            logger.error("Error in mock stream", extra={"error": str(e)})
            raise
        finally:
            self._streaming = False

    async def close(self) -> None:
        """Close the adapter and clean up resources."""
        self._streaming = False
        logger.info("Closed mock adapter")
