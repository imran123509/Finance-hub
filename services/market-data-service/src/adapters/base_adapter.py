"""Abstract base class for market data adapters."""

from abc import ABC, abstractmethod
from typing import List, Optional, AsyncIterator
from datetime import datetime
from src.utils.models import Quote, OHLCV


class BaseMarketDataAdapter(ABC):
    """
    Abstract base class for market data adapters.

    Defines the interface that all market data sources must implement.
    """

    @abstractmethod
    async def get_quote(self, symbol: str) -> Quote:
        """
        Get current quote for a symbol.

        Args:
            symbol: Stock symbol (e.g., "AAPL")

        Returns:
            Quote object with current market data

        Raises:
            Exception: If quote cannot be retrieved
        """
        pass

    @abstractmethod
    async def get_historical(
        self,
        symbol: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        interval: str = "1d",
        limit: Optional[int] = None,
    ) -> List[OHLCV]:
        """
        Get historical OHLCV data for a symbol.

        Args:
            symbol: Stock symbol
            start_date: Start date for historical data
            end_date: End date for historical data
            interval: Time interval (1m, 5m, 15m, 1h, 1d, 1w, 1mo)
            limit: Maximum number of records to return

        Returns:
            List of OHLCV candles

        Raises:
            Exception: If historical data cannot be retrieved
        """
        pass

    @abstractmethod
    async def stream(self, symbols: List[str]) -> AsyncIterator[Quote]:
        """
        Stream quotes for multiple symbols.

        Args:
            symbols: List of stock symbols to stream

        Yields:
            Quote objects as they arrive

        Raises:
            Exception: If streaming cannot be established
        """
        pass

    @abstractmethod
    async def close(self) -> None:
        """
        Close the adapter and clean up resources.
        """
        pass
