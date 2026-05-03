# Backtesting Engine

A production-grade backtesting engine for the Finance Trading Hub, built with Python and FastAPI. Designed for hedge-fund-grade performance analysis and strategy evaluation.

## Features

- **Fast Backtesting**: 1-year daily backtests complete in <2 seconds
- **Realistic Market Simulation**: 
  - Order execution with slippage modeling
  - Commission and transaction cost tracking
  - Partial fill simulation
  - Market impact calculation
- **Synthetic Data Generation**: 
  - Geometric Brownian Motion with symbol-specific parameters
  - Realistic OHLCV data (1+ years)
  - Reproducible randomization
- **Comprehensive Performance Metrics**:
  - Sharpe Ratio (annualized)
  - Sortino Ratio
  - Maximum Drawdown (amount and duration)
  - CAGR (Compound Annual Growth Rate)
  - Win Rate, Profit Factor, Average Win/Loss Ratio
  - Calmar Ratio
  - Ulcer Index
- **Risk Metrics**:
  - Value at Risk (VaR) - historical and parametric
  - Conditional VaR (CVaR/Expected Shortfall)
  - Beta vs benchmark
  - Information Ratio
  - Tracking Error
  - Hurst Exponent (market efficiency)
- **Professional Equity Curves**: Detailed daily equity tracking
- **Trade Logging**: Complete trade records with entry/exit prices and PnL

## Architecture

```
src/
├── main.py                 # FastAPI application
├── config/
│   └── settings.py        # Pydantic configuration
├── engine/
│   ├── backtest_engine.py # Core backtesting engine
│   └── simulator.py       # Market simulator
├── data/
│   ├── data_provider.py   # Historical data provider
│   └── models.py          # Pydantic data models
├── metrics/
│   ├── performance.py     # Performance metrics
│   └── risk_metrics.py    # Risk metrics
└── utils/
    └── logger.py          # Structured logging

tests/                      # Comprehensive test suite
```

## Installation

### Requirements
- Python 3.11+
- FastAPI, Uvicorn
- NumPy, Pandas, SciPy
- Redis (optional)
- Pydantic

### Setup

```bash
# Install dependencies
pip install -r requirements.txt

# Copy environment configuration
cp .env.example .env

# Run tests
pytest tests/

# Start the service
python -m uvicorn src.main:app --host 0.0.0.0 --port 8003 --reload
```

## Docker

```bash
# Build image
docker build -t backtesting-engine:latest .

# Run container
docker run -p 8003:8003 backtesting-engine:latest

# Health check
curl http://localhost:8003/health
```

## API Endpoints

### POST /backtest/run
Run a new backtest.

**Request:**
```json
{
  "strategy_name": "simple_sma",
  "symbol": "AAPL",
  "start_date": "2024-01-01",
  "end_date": "2024-12-31",
  "initial_capital": 100000.0,
  "params": {
    "sma_short": 20,
    "sma_long": 50
  }
}
```

**Response:**
```json
{
  "id": "abc123def456",
  "status": "pending",
  "message": "Backtest queued for execution"
}
```

### GET /backtest/results/{id}
Get backtest results.

**Response (completed):**
```json
{
  "id": "abc123def456",
  "status": "completed",
  "strategy_name": "simple_sma",
  "symbol": "AAPL",
  "start_date": "2024-01-01",
  "end_date": "2024-12-31",
  "initial_capital": 100000.0,
  "final_equity": 115234.50,
  "total_return": 0.1523,
  "total_return_percent": 15.23,
  "cagr": 0.1523,
  "annualized_volatility": 0.2145,
  "sharpe_ratio": 0.7890,
  "sortino_ratio": 1.1234,
  "max_drawdown": 0.0856,
  "max_drawdown_duration_days": 45,
  "calmar_ratio": 1.7789,
  "win_rate": 0.6234,
  "profit_factor": 1.8945,
  "avg_win_loss_ratio": 1.5678,
  "num_trades": 125,
  "num_winning_trades": 78,
  "num_losing_trades": 47,
  "avg_holding_period_days": 2.9,
  "best_trade": 1250.50,
  "worst_trade": -850.25,
  "best_day": 0.0234,
  "worst_day": -0.0189,
  "total_commissions": 487.50,
  "var_95": -0.0234,
  "cvar_95": -0.0312,
  "execution_time_seconds": 1.23,
  "equity_curve": [
    {
      "date": "2024-01-01T00:00:00",
      "equity": 100000.0,
      "cash": 100000.0,
      "positions_value": 0.0
    },
    ...
  ],
  "trades": [
    {
      "entry_date": "2024-01-05T00:00:00",
      "entry_price": 150.25,
      "exit_date": "2024-01-12T00:00:00",
      "exit_price": 152.50,
      "side": "buy",
      "quantity": 100,
      "entry_commission": 15.03,
      "exit_commission": 15.25,
      "pnl": 219.72,
      "pnl_percent": 1.49,
      "holding_period_days": 7
    },
    ...
  ],
  "created_at": "2024-01-01T12:34:56.789000"
}
```

### GET /backtest/list
List past backtests.

**Query Parameters:**
- `limit` (int, default: 100): Maximum number of results
- `offset` (int, default: 0): Offset for pagination

**Response:**
```json
{
  "backtests": [
    {
      "id": "abc123def456",
      "status": "completed",
      "strategy_name": "simple_sma",
      "symbol": "AAPL",
      "start_date": "2024-01-01",
      "end_date": "2024-12-31",
      "initial_capital": 100000.0,
      "total_return_percent": 15.23,
      "sharpe_ratio": 0.7890,
      "max_drawdown": 0.0856,
      "num_trades": 125,
      "execution_time_seconds": 1.23,
      "created_at": "2024-01-01T12:34:56.789000"
    }
  ],
  "total": 1
}
```

### GET /health
Health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "service": "Backtesting Engine",
  "version": "1.0.0"
}
```

## Available Symbols

The engine includes realistic parameters for these symbols:
- AAPL (Apple)
- GOOGL (Google)
- MSFT (Microsoft)
- TSLA (Tesla)
- SPY (S&P 500 ETF)
- QQQ (Nasdaq 100 ETF)
- IWM (Russell 2000 ETF)
- GLD (Gold ETF)

Custom symbols will use default parameters.

## Strategy Development

Implement a strategy function with the following signature:

```python
def my_strategy(date, ohlcv, positions, cash, portfolio_value, params):
    """
    Strategy function called for each bar.
    
    Args:
        date: Current date (datetime)
        ohlcv: Current OHLCV data (Series with 'open', 'high', 'low', 'close', 'volume')
        positions: List of open Position objects
        cash: Available cash
        portfolio_value: Total portfolio value (cash + positions)
        params: Strategy parameters dict
        
    Returns:
        {"action": "buy"|"sell"|"hold", "quantity": int}
    """
    if len(positions) == 0 and cash > 0:
        # Buy signal
        quantity = int(cash / (ohlcv["close"] * 1.01))
        return {"action": "buy", "quantity": quantity}
    elif len(positions) > 0:
        # Sell signal
        return {"action": "sell", "quantity": positions[0].quantity}
    else:
        return {"action": "hold"}
```

Register your strategy:
```python
STRATEGIES["my_strategy"] = my_strategy
```

## Performance Metrics Definitions

### Sharpe Ratio
Risk-adjusted return. Higher is better. Measures excess return per unit of volatility.

### Sortino Ratio
Like Sharpe but only penalizes downside volatility. Generally higher than Sharpe for good strategies.

### Max Drawdown
Peak-to-trough decline. Largest percentage loss from peak.

### CAGR
Compound Annual Growth Rate. Average annual return.

### Calmar Ratio
CAGR divided by Max Drawdown. Reward-to-risk measure.

### Win Rate
Percentage of profitable trades.

### Profit Factor
Gross profit divided by gross loss. Should be >1 for profitable strategy.

### Value at Risk (VaR)
Loss that could occur with specified confidence level (e.g., 95%).

### Conditional VaR (Expected Shortfall)
Expected loss in worst cases beyond VaR threshold.

## Configuration

Edit `.env` to customize:

```env
# API
APP_PORT=8003
DEBUG=False

# Data
DATA_CACHE_SIZE=100
DATA_YEARS=5

# Backtesting
DEFAULT_INITIAL_CAPITAL=100000.0

# Market Simulator
COMMISSION_RATE=0.001  # 0.1%
SLIPPAGE_BPS=2.0       # 2 basis points

# Logging
LOG_LEVEL=INFO
```

## Testing

```bash
# Run all tests
pytest

# Run with coverage
pytest --cov=src tests/

# Run specific test file
pytest tests/test_backtest_engine.py

# Run with verbose output
pytest -v
```

## Performance Characteristics

- **Single Year Daily Backtest**: <2 seconds
- **Data Generation**: <1 second
- **Metric Calculation**: <500ms
- **Memory Usage**: ~100MB for 5 years of data per symbol

## Limitations

- Single-asset backtests (use multiple runs for portfolio analysis)
- Daily timeframe only (intraday data not supported)
- No options or derivatives
- No margin/leverage simulation
- No slippage on limit orders that don't fill
- Strategy runs synchronously (no lookahead bias protection needed)

## Future Enhancements

- Multi-asset portfolio optimization
- Intraday (hourly/minute) backtesting
- Walk-forward analysis
- Parameter optimization (grid search, genetic algorithms)
- Monte Carlo simulation for robustness testing
- Benchmark comparison (beta, alpha)
- Performance attribution
- Real market data integration
- Distributed backtesting across multiple cores
- Machine learning strategy framework

## Error Handling

The engine handles:
- Invalid date ranges
- Missing data
- Strategy errors (reverts to hold)
- Insufficient capital for orders
- Market conditions (gap moves, limit up/down)

All errors are logged with structured JSON format.

## Contributing

1. Write tests first
2. Run `pytest` to verify
3. Follow PEP 8 style guide
4. Update documentation
5. Submit PR with description

## License

Proprietary - Finance Trading Hub

## Support

For issues or questions, contact the Finance Trading Hub team.
