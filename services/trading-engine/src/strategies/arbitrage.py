"""
Statistical Arbitrage Strategy
Pairs trading based on cointegration and mean-reverting spreads
"""

from typing import Optional, Dict, List, Tuple
import numpy as np
from datetime import datetime
from src.strategies.base_strategy import BaseStrategy
from src.utils.indicators import TechnicalIndicators
from src.utils.models import Signal, SignalType
from src.utils.logger import get_logger

logger = get_logger(__name__)


class StatisticalArbitrageStrategy(BaseStrategy):
    """
    Statistical Arbitrage Strategy - Pairs Trading

    Uses cointegration to identify correlated asset pairs that have
    diverged. Trades the spread when it reverts to mean.

    Entry:
    - Spread Z-score > 2.0 (buy underperformer, short outperformer)
    - Confirmed by historical cointegration

    Exit:
    - Spread reverts to Z-score < 0.5
    """

    def __init__(
        self,
        strategy_id: str,
        symbols: List[str],
        pairs: Optional[List[Tuple[str, str]]] = None,
        lookback_period: int = 60,
        entry_threshold: float = 2.0,
        exit_threshold: float = 0.5,
        min_cointegration_score: float = 0.5,
        **kwargs
    ):
        """
        Initialize Statistical Arbitrage Strategy

        Args:
            strategy_id: Strategy identifier
            symbols: List of symbols to trade
            pairs: List of (symbol1, symbol2) pairs to trade
            lookback_period: Period for cointegration and spread calculation
            entry_threshold: Z-score threshold for entry
            exit_threshold: Z-score threshold for exit
            min_cointegration_score: Minimum correlation for valid pairs
            **kwargs: Additional parameters
        """
        super().__init__(
            strategy_id=strategy_id,
            strategy_type="statistical_arbitrage",
            symbols=symbols,
            **kwargs
        )

        self.lookback_period = lookback_period
        self.entry_threshold = entry_threshold
        self.exit_threshold = exit_threshold
        self.min_cointegration_score = min_cointegration_score

        # Auto-detect pairs from symbols if not provided
        if pairs is None:
            self.pairs = self._auto_detect_pairs(symbols)
        else:
            self.pairs = pairs

        # Price history for pair analysis
        self._price_history: Dict[str, List[float]] = {symbol: [] for symbol in symbols}
        self._pair_spreads: Dict[Tuple[str, str], List[float]] = {
            pair: [] for pair in self.pairs
        }
        self._hedge_ratios: Dict[Tuple[str, str], float] = {}

    def _auto_detect_pairs(self, symbols: List[str]) -> List[Tuple[str, str]]:
        """
        Auto-detect trading pairs from symbols

        Args:
            symbols: List of symbols

        Returns:
            List of symbol pairs
        """
        pairs = []
        for i in range(len(symbols)):
            for j in range(i + 1, len(symbols)):
                pairs.append((symbols[i], symbols[j]))

        logger.info(f"Auto-detected {len(pairs)} pairs for arbitrage trading")
        return pairs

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

        # Keep only last 150 prices
        if len(self._price_history[symbol]) > 150:
            self._price_history[symbol] = self._price_history[symbol][-150:]

        # Check all pairs involving this symbol
        for pair in self.pairs:
            if symbol in pair:
                if (
                    len(self._price_history[pair[0]]) >= self.lookback_period
                    and len(self._price_history[pair[1]]) >= self.lookback_period
                ):
                    signal = await self.calculate_signal(pair, market_data)
                    if signal:
                        await self.place_order(signal)

    async def calculate_signal(
        self,
        pair: Tuple[str, str],
        data: Dict
    ) -> Optional[Signal]:
        """
        Calculate statistical arbitrage signal

        Args:
            pair: Symbol pair (leg1, leg2)
            data: Market data

        Returns:
            Signal or None
        """
        symbol1, symbol2 = pair

        prices1 = np.array(self._price_history[symbol1])
        prices2 = np.array(self._price_history[symbol2])

        if len(prices1) < self.lookback_period or len(prices2) < self.lookback_period:
            return None

        # Calculate cointegration and hedge ratio
        hedge_ratio, spread_zscore = TechnicalIndicators.cointegration_score(prices1, prices2)

        # Store hedge ratio
        self._hedge_ratios[pair] = hedge_ratio

        # Calculate spread history for Z-score
        spreads = prices2 - (hedge_ratio * prices1)
        spread_mean = np.mean(spreads)
        spread_std = np.std(spreads)

        if spread_std == 0:
            return None

        # Current spread Z-score
        current_spread = spreads[-1]
        current_z = (current_spread - spread_mean) / spread_std

        # Previous Z-score
        prev_z = spread_zscore if len(spreads) > 1 else current_z

        signal = None
        confidence = 0.0

        # Correlation strength (cointegration indicator)
        correlation = np.corrcoef(prices1, prices2)[0, 1]
        correlation_strength = abs(correlation)

        metadata = {
            "spread_zscore": float(current_z),
            "hedge_ratio": float(hedge_ratio),
            "correlation": float(correlation),
            "spread_value": float(current_spread),
            "spread_mean": float(spread_mean),
            "spread_std": float(spread_std),
        }

        # Entry signal - spread has diverged
        if (
            abs(current_z) > self.entry_threshold
            and correlation_strength > self.min_cointegration_score
        ):
            # Spread is positive: symbol2 expensive vs symbol1, short pair
            if current_z > self.entry_threshold and prev_z <= self.entry_threshold:
                confidence = min(abs(current_z) / 3.0, 1.0)
                confidence *= (correlation_strength / 1.0)  # Weight by correlation

                if confidence > 0.65:
                    signal = Signal(
                        strategy_id=self.strategy_id,
                        symbol=f"{symbol1}:{symbol2}",  # Paired symbol
                        signal_type=SignalType.SELL,  # Short the pair
                        price=current_spread,
                        quantity=1,  # Represents the pair
                        confidence=confidence,
                        timestamp=datetime.utcnow(),
                        metadata=metadata,
                    )

            # Spread is negative: symbol1 expensive vs symbol2, short symbol1
            elif current_z < -self.entry_threshold and prev_z >= -self.entry_threshold:
                confidence = min(abs(current_z) / 3.0, 1.0)
                confidence *= (correlation_strength / 1.0)

                if confidence > 0.65:
                    signal = Signal(
                        strategy_id=self.strategy_id,
                        symbol=f"{symbol1}:{symbol2}",
                        signal_type=SignalType.BUY,  # Long the pair
                        price=current_spread,
                        quantity=1,
                        confidence=confidence,
                        timestamp=datetime.utcnow(),
                        metadata=metadata,
                    )

        # Exit signal - spread reverts to mean
        elif (
            abs(current_z) < self.exit_threshold
            and pair in self._pair_spreads
            and len(self._pair_spreads[pair]) > 0
        ):
            signal = Signal(
                strategy_id=self.strategy_id,
                symbol=f"{symbol1}:{symbol2}",
                signal_type=SignalType.EXIT,
                price=current_spread,
                quantity=1,
                confidence=0.85,
                timestamp=datetime.utcnow(),
                metadata=metadata,
            )

        # Store spread for history
        if pair not in self._pair_spreads:
            self._pair_spreads[pair] = []

        self._pair_spreads[pair].append(current_spread)
        if len(self._pair_spreads[pair]) > 150:
            self._pair_spreads[pair] = self._pair_spreads[pair][-150:]

        if signal:
            logger.info(
                f"Arbitrage Signal: {symbol1}/{symbol2} {signal.signal_type} "
                f"Z-score={current_z:.2f} Correlation={correlation:.2f} Confidence={confidence:.2f}"
            )

        return signal

    def get_status(self) -> Dict:
        """Get strategy status with parameters"""
        status = super().get_status()

        pair_status = {}
        for pair in self.pairs:
            if pair in self._price_history and len(self._price_history[pair[0]]) > 0:
                pair_status[f"{pair[0]}:{pair[1]}"] = {
                    "data_points": len(self._price_history[pair[0]]),
                    "hedge_ratio": self._hedge_ratios.get(pair, 1.0),
                }

        status.update({
            "parameters": {
                "lookback_period": self.lookback_period,
                "entry_threshold": self.entry_threshold,
                "exit_threshold": self.exit_threshold,
                "min_cointegration_score": self.min_cointegration_score,
                "num_pairs": len(self.pairs),
            },
            "pair_status": pair_status,
        })
        return status
