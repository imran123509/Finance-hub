"""
Technical indicators library with numpy-based calculations
Production-grade indicators for strategy use
"""

import numpy as np
import pandas as pd
from typing import Tuple, Optional
from scipy import stats


class TechnicalIndicators:
    """Collection of technical indicator calculations"""

    @staticmethod
    def sma(prices: np.ndarray, period: int) -> np.ndarray:
        """
        Simple Moving Average

        Args:
            prices: Array of prices
            period: Lookback period

        Returns:
            Array of SMA values
        """
        if len(prices) < period:
            return np.full_like(prices, np.nan, dtype=float)

        sma = np.convolve(prices, np.ones(period) / period, mode='valid')
        return np.concatenate([np.full(period - 1, np.nan), sma])

    @staticmethod
    def ema(prices: np.ndarray, period: int) -> np.ndarray:
        """
        Exponential Moving Average

        Args:
            prices: Array of prices
            period: Lookback period

        Returns:
            Array of EMA values
        """
        if len(prices) < period:
            return np.full_like(prices, np.nan, dtype=float)

        ema = np.zeros_like(prices, dtype=float)
        multiplier = 2.0 / (period + 1)

        # First value is SMA
        ema[period - 1] = np.mean(prices[:period])

        # Calculate EMA
        for i in range(period, len(prices)):
            ema[i] = (prices[i] - ema[i - 1]) * multiplier + ema[i - 1]

        # Fill earlier values with nan
        ema[:period - 1] = np.nan

        return ema

    @staticmethod
    def rsi(prices: np.ndarray, period: int = 14) -> np.ndarray:
        """
        Relative Strength Index

        Args:
            prices: Array of prices
            period: Lookback period (default 14)

        Returns:
            Array of RSI values (0-100)
        """
        if len(prices) < period + 1:
            return np.full_like(prices, np.nan, dtype=float)

        # Calculate price changes
        deltas = np.diff(prices)
        seed = deltas[:period + 1]

        # Separate gains and losses
        up = seed[seed >= 0].sum() / period
        down = -seed[seed < 0].sum() / period

        rs = np.zeros_like(prices, dtype=float)
        rsi = np.zeros_like(prices, dtype=float)

        rsi[:period] = np.nan

        for i in range(period, len(prices)):
            delta = deltas[i - 1]

            if delta > 0:
                up = (up * (period - 1) + delta) / period
                down = (down * (period - 1)) / period
            else:
                up = (up * (period - 1)) / period
                down = (down * (period - 1) - delta) / period

            rs[i] = up / down if down != 0 else 0
            rsi[i] = 100 - (100 / (1 + rs[i]))

        return rsi

    @staticmethod
    def macd(prices: np.ndarray, fast: int = 12, slow: int = 26, signal: int = 9) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        MACD (Moving Average Convergence Divergence)

        Args:
            prices: Array of prices
            fast: Fast EMA period (default 12)
            slow: Slow EMA period (default 26)
            signal: Signal line period (default 9)

        Returns:
            Tuple of (macd_line, signal_line, histogram)
        """
        ema_fast = TechnicalIndicators.ema(prices, fast)
        ema_slow = TechnicalIndicators.ema(prices, slow)

        macd_line = ema_fast - ema_slow
        signal_line = TechnicalIndicators.ema(macd_line, signal)
        histogram = macd_line - signal_line

        return macd_line, signal_line, histogram

    @staticmethod
    def bollinger_bands(prices: np.ndarray, period: int = 20, num_std: float = 2.0) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Bollinger Bands

        Args:
            prices: Array of prices
            period: Moving average period (default 20)
            num_std: Number of standard deviations (default 2.0)

        Returns:
            Tuple of (upper_band, middle_band, lower_band)
        """
        middle_band = TechnicalIndicators.sma(prices, period)

        # Calculate standard deviation
        std_dev = np.zeros_like(prices, dtype=float)
        for i in range(period - 1, len(prices)):
            std_dev[i] = np.std(prices[i - period + 1:i + 1])
        std_dev[:period - 1] = np.nan

        upper_band = middle_band + (std_dev * num_std)
        lower_band = middle_band - (std_dev * num_std)

        return upper_band, middle_band, lower_band

    @staticmethod
    def atr(high: np.ndarray, low: np.ndarray, close: np.ndarray, period: int = 14) -> np.ndarray:
        """
        Average True Range

        Args:
            high: Array of high prices
            low: Array of low prices
            close: Array of close prices
            period: Lookback period (default 14)

        Returns:
            Array of ATR values
        """
        tr = np.zeros_like(close, dtype=float)

        # Calculate true range
        tr[0] = high[0] - low[0]
        for i in range(1, len(close)):
            tr[i] = max(
                high[i] - low[i],
                abs(high[i] - close[i - 1]),
                abs(low[i] - close[i - 1])
            )

        # Calculate ATR as EMA of TR
        atr = TechnicalIndicators.ema(tr, period)

        return atr

    @staticmethod
    def z_score(prices: np.ndarray, period: int = 20) -> np.ndarray:
        """
        Z-Score calculation for mean reversion

        Args:
            prices: Array of prices
            period: Lookback period

        Returns:
            Array of Z-scores
        """
        if len(prices) < period:
            return np.full_like(prices, np.nan, dtype=float)

        z_scores = np.zeros_like(prices, dtype=float)
        z_scores[:period - 1] = np.nan

        for i in range(period - 1, len(prices)):
            window = prices[i - period + 1:i + 1]
            mean = np.mean(window)
            std = np.std(window)

            if std > 0:
                z_scores[i] = (prices[i] - mean) / std
            else:
                z_scores[i] = 0

        return z_scores

    @staticmethod
    def cointegration_score(x: np.ndarray, y: np.ndarray) -> Tuple[float, float]:
        """
        Calculate cointegration between two price series using Johansen's method

        Args:
            x: First price series
            y: Second price series

        Returns:
            Tuple of (hedge_ratio, spread_zscore)
        """
        # Calculate optimal hedge ratio via OLS
        x_reshaped = x.reshape(-1, 1)
        coefficients = np.linalg.lstsq(x_reshaped, y, rcond=None)[0]
        hedge_ratio = coefficients[0]

        # Calculate spread
        spread = y - (hedge_ratio * x)

        # Z-score of spread
        spread_mean = np.mean(spread)
        spread_std = np.std(spread)

        if spread_std > 0:
            spread_zscore = (spread[-1] - spread_mean) / spread_std
        else:
            spread_zscore = 0

        return hedge_ratio, spread_zscore

    @staticmethod
    def returns(prices: np.ndarray, periods: int = 1) -> np.ndarray:
        """
        Calculate returns (log or simple)

        Args:
            prices: Array of prices
            periods: Number of periods for return calculation

        Returns:
            Array of returns
        """
        return np.diff(prices, n=periods) / prices[:-periods]

    @staticmethod
    def volatility(prices: np.ndarray, period: int = 20, annualization_factor: float = 252.0) -> np.ndarray:
        """
        Calculate rolling volatility

        Args:
            prices: Array of prices
            period: Rolling window period
            annualization_factor: Trading days per year (252 for daily)

        Returns:
            Array of volatility values
        """
        returns = TechnicalIndicators.returns(prices)
        volatility = np.zeros_like(prices, dtype=float)
        volatility[0] = np.nan

        for i in range(period, len(returns)):
            window_returns = returns[i - period:i]
            volatility[i] = np.std(window_returns) * np.sqrt(annualization_factor)

        volatility[:period] = np.nan
        return volatility
