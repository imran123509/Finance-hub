"""
Mean Reversion Strategy
Z-score based mean reversion with Bollinger Bands confirmation
"""

from typing import Optional, Dict, List
import numpy as np
from datetime import datetime
from src.strategies.base_strategy import BaseStrategy
from src.utils.indicators import TechnicalIndicators
from src.utils.models import Signal, SignalType
from src.utils.logger import get_logger

logger = get_logger(__name__)


class MeanReversionStrategy(BaseStrategy):
    """
    Mean Reversion Strategy based on Z-score and Bollinger Bands

    Entry:
    - Z-score > 2.0 for short (oversold)
    - Z-score < -2.0 for long (overbought)

    Exit:
    - Z-score reverts to 0 or near equilibrium
    - Price crosses middle Bollinger Band
    """

    def __init__(
        self,
        strategy_id: str,
        symbols: List[str],
        lookback_period: int = 20,
        entry_threshold: float = 2.0,
        exit_threshold: float = 0.5,
        use_bollinger_confirmation: bool = True,
        **kwargs
    ):
        """
        Initialize Mean Reversion Strategy

        Args:
            strategy_id: Strategy identifier
            symbols: List of symbols to trade
            lookback_period: Period for SMA and Z-score (default 20)
            entry_threshold: Z-score threshold for entry (default 2.0)
            exit_threshold: Z-score threshold for exit (default 0.5)
            use_bollinger_confirmation: Use Bollinger Bands for confirmation
            **kwargs: Additional parameters
        """
        super().__init__(
            strategy_id=strategy_id,
            strategy_type="mean_reversion",
            symbols=symbols,
            **kwargs
        )

        self.lookback_period = lookback_period
        self.entry_threshold = entry_threshold
        self.exit_threshold = exit_threshold
        self.use_bollinger_confirmation = use_bollinger_confirmation

        # Price history for indicator calculation
        self._price_history: Dict[str, List[float]] = {symbol: [] for symbol in symbols}
        self._signal_cache: Dict[str, Dict] = {}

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

        # Update price history
        if symbol not in self._price_history:
            self._price_history[symbol] = []

        self._price_history[symbol].append(price)

        # Keep only last 100 prices
        if len(self._price_history[symbol]) > 100:
            self._price_history[symbol] = self._price_history[symbol][-100:]

        # Generate signal if enough data
        if len(self._price_history[symbol]) >= self.lookback_period:
            signal = await self.calculate_signal(symbol, market_data)
            if signal:
                await self.place_order(signal)

    async def calculate_signal(self, symbol: str, data: Dict) -> Optional[Signal]:
        """
        Calculate mean reversion signal

        Args:
            symbol: Asset symbol
            data: Market data

        Returns:
            Signal or None
        """
        prices = np.array(self._price_history[symbol])
        if len(prices) < self.lookback_period:
            return None

        # Calculate indicators
        z_scores = TechnicalIndicators.z_score(prices, self.lookback_period)
        sma = TechnicalIndicators.sma(prices, self.lookback_period)
        upper_bb, middle_bb, lower_bb = TechnicalIndicators.bollinger_bands(
            prices, self.lookback_period
        )

        # Get current values
        current_price = prices[-1]
        current_z = z_scores[-1]
        current_sma = sma[-1]

        # Check for NaN
        if np.isnan(current_z) or np.isnan(current_sma):
            return None

        # Previous Z-score for comparison
        prev_z = z_scores[-2] if len(z_scores) > 1 else current_z

        signal = None
        confidence = 0.0
        metadata = {
            "z_score": float(current_z),
            "sma": float(current_sma),
            "upper_bb": float(upper_bb[-1]) if not np.isnan(upper_bb[-1]) else None,
            "lower_bb": float(lower_bb[-1]) if not np.isnan(lower_bb[-1]) else None,
            "middle_bb": float(middle_bb[-1]) if not np.isnan(middle_bb[-1]) else None,
        }

        # Mean reversion entry signals
        if current_z > self.entry_threshold and prev_z <= self.entry_threshold:
            # Price is too high - short signal (mean reversion down)
            confidence = min(abs(current_z) / 3.0, 1.0)  # Normalize to 0-1

            # Confirmation: price above upper Bollinger Band
            if self.use_bollinger_confirmation:
                if np.isnan(upper_bb[-1]) or current_price <= upper_bb[-1]:
                    confidence *= 0.7
                else:
                    confidence *= 1.0

            if confidence > 0.6:
                signal = Signal(
                    strategy_id=self.strategy_id,
                    symbol=symbol,
                    signal_type=SignalType.SELL,
                    price=current_price,
                    quantity=100,  # Base quantity, will be sized by risk manager
                    confidence=confidence,
                    timestamp=datetime.utcnow(),
                    metadata=metadata,
                )

        elif current_z < -self.entry_threshold and prev_z >= -self.entry_threshold:
            # Price is too low - long signal (mean reversion up)
            confidence = min(abs(current_z) / 3.0, 1.0)

            # Confirmation: price below lower Bollinger Band
            if self.use_bollinger_confirmation:
                if np.isnan(lower_bb[-1]) or current_price >= lower_bb[-1]:
                    confidence *= 0.7
                else:
                    confidence *= 1.0

            if confidence > 0.6:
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

        # Exit signals - when mean reversion completes
        elif (
            abs(current_z) < self.exit_threshold
            and symbol in self._positions
            and self._positions[symbol].get("quantity", 0) != 0
        ):
            signal = Signal(
                strategy_id=self.strategy_id,
                symbol=symbol,
                signal_type=SignalType.EXIT,
                price=current_price,
                quantity=abs(self._positions[symbol]["quantity"]),
                confidence=0.9,
                timestamp=datetime.utcnow(),
                metadata=metadata,
            )

        if signal:
            logger.info(
                f"Mean Reversion Signal: {symbol} {signal.signal_type} "
                f"Z-score={current_z:.2f} Confidence={confidence:.2f}"
            )

        return signal

    def get_status(self) -> Dict:
        """Get strategy status with parameters"""
        status = super().get_status()
        status.update({
            "parameters": {
                "lookback_period": self.lookback_period,
                "entry_threshold": self.entry_threshold,
                "exit_threshold": self.exit_threshold,
                "use_bollinger_confirmation": self.use_bollinger_confirmation,
            },
            "data_points": {
                symbol: len(prices)
                for symbol, prices in self._price_history.items()
            },
        })
        return status
