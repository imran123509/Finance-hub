# Backtesting Engine - Quick Start Guide

## 5-Minute Setup

### 1. Clone and Install

```bash
cd backtesting-engine
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Run Tests

```bash
pytest tests/
```

### 3. Start Service

```bash
python -m uvicorn src.main:app --reload --port 8003
```

Visit: http://localhost:8003/docs (Swagger UI)

## Run Your First Backtest

### Via API (cURL)

```bash
# Start a backtest
curl -X POST http://localhost:8003/backtest/run \
  -H "Content-Type: application/json" \
  -d '{
    "strategy_name": "simple_sma",
    "symbol": "AAPL",
    "start_date": "2024-01-01",
    "end_date": "2024-12-31",
    "initial_capital": 100000,
    "params": {"threshold": 0.01}
  }'

# Returns: {"id": "abc123def456", "status": "pending"}

# Get results (after it completes)
curl http://localhost:8003/backtest/results/abc123def456

# List all backtests
curl http://localhost:8003/backtest/list
```

### Via Python

```python
from src.engine.backtest_engine import BacktestEngine

def my_strategy(date, ohlcv, positions, cash, portfolio_value, params):
    if len(positions) == 0 and cash > ohlcv["close"] * 100:
        return {"action": "buy", "quantity": 100}
    elif len(positions) > 0:
        return {"action": "sell", "quantity": positions[0].quantity}
    return {"action": "hold"}

engine = BacktestEngine()
results = engine.run_backtest(
    strategy=my_strategy,
    symbol="SPY",
    start_date="2024-01-01",
    end_date="2024-12-31",
    initial_capital=100000.0
)

print(f"Total Return: {results['total_return_percent']:.2f}%")
print(f"Sharpe Ratio: {results['sharpe_ratio']:.2f}")
print(f"Max Drawdown: {results['max_drawdown']:.2f}%")
```

## Key Metrics Explained

### Sharpe Ratio
How much return you get per unit of risk taken.
- **> 1.0:** Good
- **> 2.0:** Excellent
- **> 3.0:** Outstanding

### Sortino Ratio
Like Sharpe but only counts downside risk (better for strategies with asymmetric returns).
- Usually **higher** than Sharpe Ratio
- More relevant for strategies you care about minimizing losses

### Max Drawdown
Biggest peak-to-trough loss during the backtest.
- **10%:** Acceptable for most
- **20%+:** High risk
- Determine your risk tolerance first!

### Win Rate
Percentage of profitable trades.
- **> 50%:** Good
- **> 55%:** Very good
- Less important than profit factor if wins are bigger

### Profit Factor
Total wins divided by total losses.
- **> 1.5:** Good
- **> 2.0:** Excellent
- **> 3.0:** Outstanding

### CAGR
Compound Annual Growth Rate (annualized return).
- Compare against benchmark (S&P 500 ~10% historically)

## Available Symbols

```
AAPL, GOOGL, MSFT, TSLA, SPY, QQQ, IWM, GLD
```

Each has realistic parameters (volatility, drift, starting price).

## Strategy Template

```python
def strategy_template(date, ohlcv, positions, cash, portfolio_value, params):
    """
    Args:
        date: Current trading date (datetime)
        ohlcv: Current bar OHLCV (Series)
          - ohlcv['open'], 'high', 'low', 'close', 'volume'
        positions: List of open Position objects
          - positions[0].quantity, .entry_price, .current_price
          - positions[0].get_unrealized_pnl()
        cash: Available cash to trade
        portfolio_value: Total portfolio (cash + positions)
        params: Strategy parameters dict
    
    Returns:
        {"action": "buy"|"sell"|"hold", "quantity": int}
    """
    
    # Example: Simple momentum strategy
    momentum = (ohlcv['close'] - ohlcv['open']) / ohlcv['open']
    threshold = params.get('threshold', 0.01)
    
    if momentum > threshold and len(positions) == 0:
        # Buy on positive momentum
        share_price = ohlcv['close']
        shares = int(cash / share_price * 0.9)  # Use 90% of capital
        return {"action": "buy", "quantity": shares}
    
    elif momentum < -threshold and len(positions) > 0:
        # Sell on negative momentum
        return {"action": "sell", "quantity": positions[0].quantity}
    
    return {"action": "hold"}
```

## Common Strategies to Try

### 1. Buy and Hold
```python
def buy_hold(date, ohlcv, positions, cash, portfolio_value, params):
    if len(positions) == 0 and cash > ohlcv['close'] * 100:
        qty = int(cash / (ohlcv['close'] * 1.01))
        return {"action": "buy", "quantity": qty}
    return {"action": "hold"}
```

### 2. Mean Reversion
```python
def mean_reversion(date, ohlcv, positions, cash, portfolio_value, params):
    daily_return = (ohlcv['close'] - ohlcv['open']) / ohlcv['open']
    
    # Buy after big down days, sell after big up days
    if daily_return < -0.02 and len(positions) == 0:
        return {"action": "buy", "quantity": 100}
    elif daily_return > 0.02 and len(positions) > 0:
        return {"action": "sell", "quantity": positions[0].quantity}
    
    return {"action": "hold"}
```

### 3. Trend Following
```python
def trend_follow(date, ohlcv, positions, cash, portfolio_value, params):
    # Buy on gaps up, sell on gaps down
    prev_close = ohlcv['close']  # Would need history in real impl
    gap = (ohlcv['open'] - prev_close) / prev_close
    
    if gap > 0.01 and len(positions) == 0:
        return {"action": "buy", "quantity": 50}
    elif gap < -0.01 and len(positions) > 0:
        return {"action": "sell", "quantity": positions[0].quantity}
    
    return {"action": "hold"}
```

## Troubleshooting

### "No data found for symbol"
- Check symbol spelling (AAPL, not Apple)
- Verify date range is valid

### "Backtest still pending"
- Wait a moment (usually <2 seconds)
- Check service is running: `curl http://localhost:8003/health`

### "0 trades executed"
- Strategy never generated buy signal
- Cash insufficient for orders
- Examine ohlcv values in strategy

### Low Sharpe Ratio
- Increase win rate
- Reduce drawdowns
- Exit losing positions faster
- Diversify entry signals

### Strategy runs too slow
- Reduce backtest period
- Simplify calculations in strategy
- Avoid nested loops in strategy code

## Docker Setup

```bash
# Build
docker build -t backtest-engine .

# Run
docker run -p 8003:8003 backtest-engine:latest

# Health check
curl http://localhost:8003/health
```

## Next Steps

1. **Explore Metrics:** Run a simple backtest, review all metrics
2. **Write Strategy:** Implement your first strategy
3. **Optimize:** Adjust parameters and re-run
4. **Analyze:** Compare multiple strategies
5. **Integrate:** Use results in production trading

## Performance Expectations

- **1 Year Daily:** <2 seconds
- **5 Years Daily:** ~8-10 seconds
- **100 Backtests:** 2-3 minutes sequential, 30 seconds parallel

## Resources

- FastAPI Docs: http://localhost:8003/docs
- Full README: `README.md`
- Architecture: `ARCHITECTURE.md`
- Examples: `tests/test_backtest_engine.py`

## Support

For issues:
1. Check README.md
2. Review ARCHITECTURE.md
3. Check test files for examples
4. Run pytest for system health check

## Tips for Better Strategies

1. **Keep it simple:** Complex strategies often overfit
2. **Test edge cases:** What happens in crashes? Gaps?
3. **Check win rate:** Should be >50% for profitability
4. **Monitor drawdowns:** Know your pain points
5. **Use reasonable position sizing:** Default 90% of capital is safe
6. **Consider costs:** ~0.1% commission per round-trip
7. **Avoid look-ahead bias:** Only use data available at time of signal
8. **Track holding period:** Avoid high turnover (commissions add up)

Good luck with your backtesting!
