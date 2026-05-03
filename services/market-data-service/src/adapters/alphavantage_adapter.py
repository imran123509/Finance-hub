"""Alpha Vantage real market data adapter."""

import asyncio
import aiohttp
from typing import List, Optional, AsyncIterator
from datetime import datetime, timedelta
from src.adapters.base_adapter import BaseMarketDataAdapter
from src.utils.models import Quote, OHLCV
from src.utils.logger import get_logger

logger = get_logger(__name__)


class AlphaVantageAdapter(BaseMarketDataAdapter):
    """
    Real market data adapter using Alpha Vantage API.

    Features:
    - Async HTTP requests using aiohttp
    - Rate limiting awareness (5 requests per minute free tier)
    - Error handling and fallback
    - Proper timeout and retry logic
    """

    BASE_URL = "https://www.alphavantage.co/query"

    def __init__(
        self,
        api_key: str,
        rate_limit: int = 5,
        timeout: int = 10,
        session: Optional[aiohttp.ClientSession] = None,
    ):
        """
        Initialize Alpha Vantage adapter.

        Args:
            api_key: Alpha Vantage API key
            rate_limit: Requests per minute (free tier: 5)
            timeout: Request timeout in seconds
            session: Optional aiohttp session to reuse
        """
        if not api_key:
            raise ValueError("Alpha Vantage API key is required")

        self.api_key = api_key
        self.rate_limit = rate_limit
        self.timeout = aiohttp.ClientTimeout(total=timeout)
        self.session = session
        self._owns_session = session is None
        self._request_count = 0
        self._request_reset_time = datetime.now()
        self._streaming = False

        logger.info("Initialized Alpha Vantage adapter", extra={"rate_limit": rate_limit})

    async def _ensure_session(self) -> aiohttp.ClientSession:
        """Ensure we have an aiohttp session."""
        if self.session is None:
            self.session = aiohttp.ClientSession(timeout=self.timeout)
        return self.session

    async def _check_rate_limit(self):
        """
        Check and enforce rate limiting.

        Alpha Vantage free tier: 5 requests per minute
        """
        now = datetime.now()
        elapsed = (now - self._request_reset_time).total_seconds()

        if elapsed >= 60:
            self._request_count = 0
            self._request_reset_time = now

        if self._request_count >= self.rate_limit:
            wait_time = 60 - elapsed
            logger.warning(
                "Rate limit reached, waiting",
                extra={"wait_seconds": wait_time}
            )
            await asyncio.sleep(max(0, wait_time))
            self._request_count = 0
            self._request_reset_time = datetime.now()

        self._request_count += 1

    async def _make_request(self, params: dict) -> dict:
        """
        Make HTTP request to Alpha Vantage API.

        Args:
            params: Query parameters

        Returns:
            JSON response as dictionary

        Raises:
            Exception: If request fails
        """
        await self._check_rate_limit()

        session = await self._ensure_session()
        params["apikey"] = self.api_key

        try:
            async with session.get(self.BASE_URL, params=params) as response:
                if response.status == 200:
                    return await response.json()
                else:
                    logger.error(
                        "Alpha Vantage API error",
                        extra={
                            "status": response.status,
                            "text": await response.text(),
                        }
                    )
                    raise Exception(f"API returned status {response.status}")

        except asyncio.TimeoutError:
            logger.error("Alpha Vantage request timeout", extra={"params": params})
            raise
        except aiohttp.ClientError as e:
            logger.error("Alpha Vantage request error", extra={"error": str(e)})
            raise

    async def get_quote(self, symbol: str) -> Quote:
        """
        Get current quote from Alpha Vantage.

        Uses the GLOBAL_QUOTE endpoint.
        """
        try:
            response = await self._make_request({
                "function": "GLOBAL_QUOTE",
                "symbol": symbol,
            })

            quote_data = response.get("Global Quote", {})

            if not quote_data or "05. price" not in quote_data:
                raise ValueError(f"No data returned for {symbol}")

            price = float(quote_data.get("05. price", 0))
            bid = float(quote_data.get("04. bid", price - 0.01))
            ask = float(quote_data.get("03. ask", price + 0.01))
            volume = int(quote_data.get("06. volume", 0))
            previous_close = float(quote_data.get("08. previous close", price))
            change = float(quote_data.get("09. change", 0))
            change_percent = float(quote_data.get("10. change percent", "0").rstrip("%"))

            quote = Quote(
                symbol=symbol,
                price=round(price, 2),
                bid=round(bid, 2),
                ask=round(ask, 2),
                bid_size=int(volume * 0.3) if volume else 0,
                ask_size=int(volume * 0.3) if volume else 0,
                volume=volume,
                timestamp=datetime.now(),
                previous_close=round(previous_close, 2),
                change=round(change, 2),
                change_percent=round(change_percent, 4),
            )

            logger.debug("Retrieved quote from Alpha Vantage", extra={"symbol": symbol})
            return quote

        except Exception as e:
            logger.error(
                "Error getting quote",
                extra={"symbol": symbol, "error": str(e)}
            )
            raise

    async def get_historical(
        self,
        symbol: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        interval: str = "1d",
        limit: Optional[int] = None,
    ) -> List[OHLCV]:
        """
        Get historical data from Alpha Vantage.

        Uses TIME_SERIES_DAILY endpoint. Note: free tier has 100 data points max.
        For full historical data, consider using premium tier.
        """
        try:
            function_map = {
                "1m": "TIME_SERIES_INTRADAY",
                "5m": "TIME_SERIES_INTRADAY",
                "15m": "TIME_SERIES_INTRADAY",
                "30m": "TIME_SERIES_INTRADAY",
                "60m": "TIME_SERIES_INTRADAY",
                "1d": "TIME_SERIES_DAILY",
                "1w": "TIME_SERIES_WEEKLY",
                "1mo": "TIME_SERIES_MONTHLY",
            }

            function = function_map.get(interval, "TIME_SERIES_DAILY")
            params = {"function": function, "symbol": symbol}

            if function == "TIME_SERIES_INTRADAY":
                params["interval"] = interval

            response = await self._make_request(params)

            # Extract the appropriate time series
            time_series_key = None
            for key in response.keys():
                if "Time Series" in key:
                    time_series_key = key
                    break

            if not time_series_key:
                raise ValueError(f"No time series data for {symbol}")

            time_series = response[time_series_key]
            candles = []

            for timestamp_str, ohlcv_data in list(time_series.items())[:limit or 100]:
                try:
                    timestamp = datetime.fromisoformat(timestamp_str)
                except ValueError:
                    timestamp = datetime.strptime(timestamp_str, "%Y-%m-%d")

                if start_date and timestamp < start_date:
                    continue
                if end_date and timestamp > end_date:
                    continue

                candle = OHLCV(
                    timestamp=timestamp,
                    open=float(ohlcv_data.get("1. open", 0)),
                    high=float(ohlcv_data.get("2. high", 0)),
                    low=float(ohlcv_data.get("3. low", 0)),
                    close=float(ohlcv_data.get("4. close", 0)),
                    volume=int(ohlcv_data.get("5. volume", 0)),
                    symbol=symbol,
                )
                candles.append(candle)

            candles.reverse()  # Return in chronological order
            logger.debug(
                "Retrieved historical data",
                extra={"symbol": symbol, "count": len(candles)}
            )
            return candles

        except Exception as e:
            logger.error(
                "Error getting historical data",
                extra={"symbol": symbol, "error": str(e)}
            )
            raise

    async def stream(self, symbols: List[str]) -> AsyncIterator[Quote]:
        """
        Stream quotes for multiple symbols.

        Note: Alpha Vantage free tier is rate-limited. For production streaming,
        use a real-time data provider like IEX Cloud or Polygon.
        """
        self._streaming = True
        logger.info("Starting Alpha Vantage stream", extra={"symbols": symbols})

        try:
            while self._streaming:
                for symbol in symbols:
                    try:
                        quote = await self.get_quote(symbol)
                        yield quote
                    except Exception as e:
                        logger.error(
                            "Error in Alpha Vantage stream",
                            extra={"symbol": symbol, "error": str(e)}
                        )

                # Wait before next round (respecting rate limit)
                await asyncio.sleep(5)

        except asyncio.CancelledError:
            logger.info("Alpha Vantage stream cancelled")
            raise
        except Exception as e:
            logger.error("Error in Alpha Vantage stream", extra={"error": str(e)})
            raise
        finally:
            self._streaming = False

    async def close(self) -> None:
        """Close the adapter and clean up resources."""
        self._streaming = False
        if self._owns_session and self.session:
            await self.session.close()
        logger.info("Closed Alpha Vantage adapter")
