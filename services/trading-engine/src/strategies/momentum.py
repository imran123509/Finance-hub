"""
Momentum Strategy
RSI and MACD based trend following with volume confirmation
"""

from typing import Optional, Dict, List
import numpy as np
from datetime import datetime
from src.strategies.base_strategy import BaseStrategy
from src.utils.indicators import TechnicalIndicators
from src.utils.models import Signal, SignalType
from src.utils.logger import get_logger

logger = get_logger(__name__)


class MomentumStrategy(BaseStrategy):
    """
    Momentum Strategy using RSI and MACD

    Entry Signals:
    - RSI < 30 (oversold) combined with MACD bullish crossover -> Long
    - RSI > 70 (overbought) combined with MACD bearish crossover -> Short

    Exit Signals:
    - RSI returns to neutral (40-60) or reverses
    - MACD histogram reversal
    - Stop loss or take profit hit
    """

    def __init__(
        self,
        strategy_id: str,
        symbols: List[str],
        rsi_period: int = 14,
        rsi_oversold: float = 30.0,
        rsi_overbought: float = 70.0,
        macd_fast: int = 12,
        macd_slow: int = 26,
        macd_signal: int = 9,
        volume_confirmation: bool = True,
        trailing_stop_pct: float = 2.0,
        **kwargs
    ):
        """
        Initialize Momentum Strategy

        Args:
            strategy_id: Strategy identifier
            symbols: List of symbols to trade
            rsi_period: RSI period (default 14)
            rsi_oversold: RSI oversold threshold (default 30)
            rsi_overbought: RSI overbought threshold (default 70)
            macd_fast: MACD fast period (default 12)
            macd_slow: MACD slow period (default 26)
            macd_signal: MACD signal period (default 9)
            volume_confirmation: Use volume for confirmation
            trailing_stop_pct: Trailing stop loss percentage
            **kwargs: Additional parameters
        """
        super().__init__(
            strategy_id=strategy_id,
            strategy_type="momentum",
            symbols=symbols,
            **kwargs
        )

        self.rsi_period = rsi_period
        self.rsi_oversold = rsi_oversold
        self.rsi_overbought = rsi_overbought
        self.macd_fast = macd_fast
        self.macd_slow = macd_slow
        self.macd_signal = macd_signal
        self.volume_confirmation = volume_confirmation
        self.trailing_stop_pct = trailing_stop_pct

        # Price and volume history
        self._price_history: Dict[str, List[float]] = {symbol: [] for symbol in symbols}
        self._volume_history: Dict[str, List[float]] = {symbol: [] for symbol in symbols}
        self._high_history: Dict[str, List[float]] = {symbol: [] for symbol in symbols}
        self._low_history: Dict[str, List[float]] = {symbol: [] for symbol in symbols}

    async def on_market_data(self, market_data: Dict) -> None:
        """
        Process incoming market data

        Args:
            market_data: Market data dictionary
        """
        if not self._is_active:
            return

        symbol = market_data.get("symbol")
        if symbol not in self.symbols:
            return

        price = market_data.get("price", 0)
        volume = market_data.get("volume", 0)
        high = market_data.get("high", price)
        low = market_data.get("low", price)

        # Update price history
        if symbol not in self._price_history:
            self._price_history[symbol] = []
            self._volume_history[symbol] = []
            self._high_history[symbol] = []
            self._low_history[symbol] = []

        self._price_history[symbol].append(price)
        self._volume_history[symbol].append(volume)
        self._high_history[symbol].append(high)
        self._low_history[symbol].append(low)

        # Keep only last 100 candles
        if len(self._price_history[symbol]) > 100:
            self._price_history[symbol] = self._price_history[symbol][-100:]
            self._volume_history[symbol] = self._volume_history[symbol][-100:]
            self._high_history[symbol] = self._high_history[symbol][-100:]
            self._low_history[symbol] = self._low_history[symbol][-100:]

        # Generate signal if enough data
        min_required = max(self.rsi_period, self.macd_slow) + 10
        if len(self._price_history[symbol]) >= min_required:
            signal = await self.calculate_signal(symbol, market_data)
            if signal:
                await self.place_order(signal)

    async def calculate_signal(self, symbol: str, data: Dict) -> Optional[Signal]:
        """
        Calculate momentum signal

        Args:
            symbol: Asset symbol
            data: Market data

        Returns:
            Signal or None
        """
        prices = np.array(self._price_history[symbol])
        volumes = np.array(self._volume_history[symbol])
        highs = np.array(self._high_history[symbol])
        lows = np.array(self._low_history[symbol])

        min_required = max(self.rsi_period, self.macd_slow) + 10
        if len(prices) < min_required:
            return None

        # Calculate indicators
        rsi = TechnicalIndicators.rsi(prices, self.rsi_period)
        macd, signal_line, histogram = TechnicalIndicators.macd(
            prices,
            fast=self.macd_fast,
            slow=self.macd_slow,
            signal=self.macd_signal
        )
        atr = TechnicalIndicators.atr(highs, lows, prices, 14)

        # Get current values
        current_price = prices[-1]
        current_rsi = rsi[-1]
        current_macd = macd[-1]
        current_histogram = histogram[-1]
        current_atr = atr[-1] if not np.isnan(atr[-1]) else 0

        # Previous values for crossover detection
        prev_histogram = histogram[-2] if len(histogram) > 1 else current_histogram
        prev_rsi = rsi[-2] if len(rsi) > 1 else current_rsi

        # Check for NaN
        if np.isnan(current_rsi) or np.isnan(current_macd):
            return None

        signal = None
        confidence = 0.0
        metadata = {
            "rsi": float(current_rsi),
            "macd": float(current_macd),
            "macd_histogram": float(current_histogram),
            "atr": float(current_atr),
        }

        # Volume analysis for confirmation
        avg_volume = np.mean(volumes[-20:]) if len(volumes) >= 20 else volumes[-1]
        current_volume = volumes[-1]
        volume_confirmation_score = (
            current_volume / avg_volume if avg_volume > 0 else 1.0
        )

        # Bullish momentum signal
        if (
            current_rsi < self.rsi_oversold
            and current_histogram > 0
            and prev_histogram <= 0
        ):
            # MACD bullish crossover in oversold territory
            confidence = 0.7 + (self.rsi_oversold - current_rsi) / 100.0 * 0.3

            # Volume confirmation
            if self.volume_confirmation:
                if volume_confirmation_score > 1.0:
                    confidence *= 1.1
                else:
                    confidence *= 0.9

            confidence = min(confidence, 1.0)

            if confidence > 0.65:
                signal = Signal(
                    strategy_id=self.strategy_id,
                    symbol=symbol,
                    signal_type=SignalType.BUY,
                    price=current_price,
                    quantity=100,
                    confidence=confidence,
                    timestamp=datetime.utcnow(),
                    metadata=metadata,
                )

        # Bearish momentum signal
        elif (
            current_rsi > self.rsi_overbought
            and current_histogram < 0
            and prev_histogram >= 0
        ):
            # MACD bearish crossover in overbought territory
            confidence = 0.7 + (current_rsi - self.rsi_overbought) / 100.0 * 0.3

            # Volume confirmation
            if self.volume_confirmation:
                if volume_confirmation_score > 1.0:
                    confidence *= 1.1
                else:
                    confidence *= 0.9

            confidence = min(confidence, 1.0)

            if confidence > 0.65:
                signal = Signal(
                    strategy_id=self.strategy_id,
                    symbol=symbol,
                    signal_type=SignalType.SELL,
                    price=current_price,
                    quantity=100,
                    confidence=confidence,
                    timestamp=datetime.utcnow(),
                    metadata=metadata,
                )

        # Exit signals - momentum reversal
        elif (
            symbol in self._positions
            and self._positions[symbol].get("quantity", 0) != 0
        ):
            position_qty = self._positions[symbol]["quantity"]
            has_momentum = False

            # Check if momentum has reversed significantly
            if position_qty > 0 and current_histogram < 0:
                # Long position with bearish histogram
                has_momentum = True
            elif position_qty < 0 and current_histogram > 0:
                # Short position with bullish histogram
                has_momentum = True

            if has_momentum:
                signal = Signal(
                    strategy_id=self.strategy_id,
                    symbol=symbol,
                    signal_type=SignalType.EXIT,
                    price=current_price,
                    quantity=abs(position_qty),
                    confidence=0.8,
                    timestamp=datetime.utcnow(),
                    metadata=metadata,
                )

        if signal:
            logger.info(
                f"Momentum Signal: {symbol} {signal.signal_type} "
                f"RSI={current_rsi:.1f} Confidence={confidence:.2f}"
            )

        return signal

    def get_status(self) -> Dict:
        """Get strategy status with parameters"""
        status = super().get_status()
        status.update({
            "parameters": {
                "rsi_period": self.rsi_period,
                "rsi_oversold": self.rsi_oversold,
                "rsi_overbought": self.rsi_overbought,
                "macd_fast": self.macd_fast,
                "macd_slow": self.macd_slow,
                "macd_signal": self.macd_signal,
                "volume_confirmation": self.volume_confirmation,
                "trailing_stop_pct": self.trailing_stop_pct,
            },
            "data_points": {
                symbol: len(prices)
                for symbol, prices in self._price_history.items()
            },
        })
        return status
