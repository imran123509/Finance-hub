"""Factory for creating market data adapters."""

from typing import Optional
from src.adapters.base_adapter import BaseMarketDataAdapter
from src.adapters.mock_adapter import MockMarketDataAdapter
from src.adapters.alphavantage_adapter import AlphaVantageAdapter
from src.utils.logger import get_logger

logger = get_logger(__name__)


class AdapterFactory:
    """Factory class for creating market data adapters."""

    @staticmethod
    def create_adapter(
        mode: str,
        settings: "Settings",  # type: ignore
    ) -> BaseMarketDataAdapter:
        """
        Create appropriate market data adapter based on configuration.

        Args:
            mode: Mode string (mock, alphavantage, or live)
            settings: Settings object with configuration

        Returns:
            Market data adapter instance

        Raises:
            ValueError: If mode is not supported
        """
        mode = mode.lower().strip()

        if mode == "mock":
            logger.info("Creating mock market data adapter")
            return MockMarketDataAdapter(
                symbols=settings.mock_symbols,
                initial_prices=settings.mock_initial_prices,
                volatility=settings.mock_volatility,
                drift=settings.mock_drift,
                market_open_hour=settings.market_open_hour,
                market_open_minute=settings.market_open_minute,
                market_close_hour=settings.market_close_hour,
                market_close_minute=settings.market_close_minute,
            )

        elif mode == "alphavantage":
            if not settings.alpha_vantage_api_key:
                raise ValueError(
                    "Alpha Vantage API key required for alphavantage mode. "
                    "Set ALPHA_VANTAGE_API_KEY environment variable."
                )
            logger.info("Creating Alpha Vantage market data adapter")
            return AlphaVantageAdapter(
                api_key=settings.alpha_vantage_api_key,
                rate_limit=settings.alpha_vantage_rate_limit,
            )

        elif mode == "live":
            logger.warning(
                "Live mode not yet implemented. Falling back to mock adapter."
            )
            return MockMarketDataAdapter(
                symbols=settings.mock_symbols,
                initial_prices=settings.mock_initial_prices,
                volatility=settings.mock_volatility,
                drift=settings.mock_drift,
                market_open_hour=settings.market_open_hour,
                market_open_minute=settings.market_open_minute,
                market_close_hour=settings.market_close_hour,
                market_close_minute=settings.market_close_minute,
            )

        else:
            raise ValueError(
                f"Unsupported adapter mode: {mode}. "
                f"Supported modes: mock, alphavantage, live"
            )
