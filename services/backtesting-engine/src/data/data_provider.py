"""Historical data provider with synthetic data generation."""
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, Tuple, Optional
from functools import lru_cache
import hashlib


class DataProvider:
    """Provides historical OHLCV data for backtesting."""

    # Realistic parameters for different symbols (annualized)
    SYMBOL_PARAMS = {
        "AAPL": {"drift": 0.15, "volatility": 0.25, "starting_price": 150.0},
        "GOOGL": {"drift": 0.18, "volatility": 0.28, "starting_price": 140.0},
        "MSFT": {"drift": 0.16, "volatility": 0.22, "starting_price": 370.0},
        "TSLA": {"drift": 0.12, "volatility": 0.45, "starting_price": 250.0},
        "SPY": {"drift": 0.10, "volatility": 0.18, "starting_price": 450.0},
        "QQQ": {"drift": 0.14, "volatility": 0.25, "starting_price": 380.0},
        "IWM": {"drift": 0.09, "volatility": 0.22, "starting_price": 190.0},
        "GLD": {"drift": 0.05, "volatility": 0.15, "starting_price": 180.0},
    }

    def __init__(self, cache_size: int = 100):
        """Initialize data provider."""
        self.cache_size = cache_size
        self._cache: Dict[str, pd.DataFrame] = {}

    def get_data(
        self,
        symbol: str,
        start_date: str,
        end_date: str,
    ) -> pd.DataFrame:
        """Get OHLCV data for a symbol and date range."""
        start = pd.to_datetime(start_date)
        end = pd.to_datetime(end_date)

        # Generate full data from 5 years ago to ensure we have enough data
        gen_start = end - timedelta(days=365 * 5)

        # Check cache
        cache_key = self._get_cache_key(symbol, gen_start, end)
        if cache_key in self._cache:
            df = self._cache[cache_key]
            return df[(df.index >= start) & (df.index <= end)].copy()

        # Generate synthetic data
        df = self._generate_synthetic_data(symbol, gen_start, end)

        # Cache it (with simple LRU eviction)
        if len(self._cache) >= self.cache_size:
            self._cache.pop(next(iter(self._cache)))
        self._cache[cache_key] = df.copy()

        # Return filtered data
        return df[(df.index >= start) & (df.index <= end)].copy()

    def _generate_synthetic_data(
        self,
        symbol: str,
        start_date: datetime,
        end_date: datetime,
    ) -> pd.DataFrame:
        """Generate synthetic OHLCV data using geometric Brownian motion."""
        # Get symbol parameters or use defaults
        params = self.SYMBOL_PARAMS.get(
            symbol, {"drift": 0.10, "volatility": 0.25, "starting_price": 100.0}
        )

        drift = params["drift"]
        volatility = params["volatility"]
        S0 = params["starting_price"]

        # Convert to daily parameters
        daily_drift = drift / 252
        daily_vol = volatility / np.sqrt(252)

        # Generate dates (trading days only)
        dates = pd.bdate_range(start=start_date, end=end_date)
        n_days = len(dates)

        # Set seed based on symbol for reproducibility
        seed = int(hashlib.md5(symbol.encode()).hexdigest(), 16) % 2**32
        rng = np.random.RandomState(seed)

        # Generate daily returns using GBM
        Z = rng.standard_normal(n_days)
        returns = daily_drift + daily_vol * Z

        # Generate prices
        prices = S0 * np.exp(np.cumsum(returns))

        # Generate realistic OHLC data
        # High = Open * (1 + intraday_vol)
        # Low = Open * (1 - intraday_vol)
        # Close = previous day's effect

        opens = prices.copy()
        closes = prices.copy()

        # Intraday volatility (typically 40% of daily volatility)
        intraday_vol = daily_vol * 0.4

        highs = np.zeros(n_days)
        lows = np.zeros(n_days)

        for i in range(n_days):
            # Random intraday range
            range_pct = abs(rng.normal(0, intraday_vol))
            highs[i] = opens[i] * (1 + range_pct)
            lows[i] = opens[i] * (1 - range_pct)

            # Close is somewhere in the range
            if i < n_days - 1:
                closes[i] = opens[i] * (1 + rng.uniform(-range_pct, range_pct))

        # Ensure OHLC ordering
        for i in range(n_days):
            highs[i] = max(opens[i], closes[i], highs[i])
            lows[i] = min(opens[i], closes[i], lows[i])

        # Generate volume (in units, typically 1-5M shares)
        avg_volume = 2_000_000
        volume = rng.lognormal(
            mean=np.log(avg_volume), sigma=0.5, size=n_days
        ).astype(int)

        # Create DataFrame
        df = pd.DataFrame(
            {
                "open": opens,
                "high": highs,
                "low": lows,
                "close": closes,
                "volume": volume,
            },
            index=dates,
        )

        df.index.name = "date"
        return df

    def _get_cache_key(self, symbol: str, start: datetime, end: datetime) -> str:
        """Generate cache key."""
        return f"{symbol}_{start.date()}_{end.date()}"

    def get_available_symbols(self) -> list:
        """Get list of available symbols."""
        return list(self.SYMBOL_PARAMS.keys())

    def clear_cache(self) -> None:
        """Clear the cache."""
        self._cache.clear()
