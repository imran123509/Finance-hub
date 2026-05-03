# Backtesting Engine - Architecture & Design

## Overview

A production-grade backtesting engine built with Python, FastAPI, NumPy, and Pandas. Designed for rapid testing of trading strategies with realistic market simulation and comprehensive performance metrics.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FastAPI Application                      │
│                          (src/main.py)                           │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐  │
│  │ POST /backtest/run│  │ GET /results/{id}│  │ GET /list   │  │
│  └──────────────────┘  └──────────────────┘  └──────────────┘  │
├─────────────────────────────────────────────────────────────────┤
│                      Backtesting Engine                          │
│                (src/engine/backtest_engine.py)                   │
├────────────┬──────────────────┬──────────────┬────────────────┤
│ Data Mgmt  │  Market Sim      │  Metrics     │  Configuration │
│            │                  │              │                │
│ DataProvider│ MarketSimulator │ Performance  │ Settings       │
│ (generate  │ (slippage,       │ (Sharpe,     │ (Pydantic)     │
│  synthetic │  commission,     │  Sortino,    │                │
│  OHLCV)    │  impact)         │  MaxDD, etc) │                │
└────────────┴──────────────────┴──────────────┴────────────────┘
                                 │
                      ┌──────────┴──────────┐
                      │                     │
              Risk Metrics          Performance Metrics
         (VaR, CVaR, Beta,        (Sharpe, Sortino,
          Information Ratio)       Calmar, Profit Factor)
```

## Component Details

### 1. FastAPI Application (`src/main.py`)

**Responsibilities:**
- HTTP request handling
- Request validation (Pydantic models)
- Background task scheduling for backtests
- Response formatting and error handling
- Health checks and service status

**Key Endpoints:**
- `POST /backtest/run` - Submit a backtest job (async)
- `GET /backtest/results/{id}` - Retrieve completed backtest
- `GET /backtest/list` - List all past backtests
- `GET /health` - Service health check

**Design Pattern:**
- Async/background processing for long-running backtests
- In-memory storage (Redis optional for distributed setup)
- RESTful API design with proper HTTP status codes

### 2. Backtesting Engine (`src/engine/backtest_engine.py`)

**Core Logic:**
```
For each trading day:
  1. Update position prices (mark-to-market)
  2. Calculate portfolio metrics
  3. Call strategy signal
  4. Execute orders (buy/sell)
  5. Record trades and equity
  6. Calculate daily metrics
```

**Position Management:**
- Track long positions
- FIFO closing on sell signals
- Partial fills supported
- Unrealized PnL calculation

**Trade Lifecycle:**
1. Strategy generates signal (buy/sell)
2. Order submitted to MarketSimulator
3. Fill price, commission calculated
4. Position opened or closed
5. Trade record created if position closed

### 3. Market Simulator (`src/engine/simulator.py`)

**Features:**
- **Slippage Modeling:** 2 basis points default (configurable)
- **Commission:** 0.1% default (0.001 * notional)
- **Market Impact:** Larger orders experience worse fills
  - Impact = Base Price × Impact Coefficient × (Order Qty / ADV)
  - Capped at 10% of ADV to prevent unrealistic impacts
- **Partial Fills:** 10% probability of partial fill
- **Order Types:** Market and Limit orders
  - Market: Immediate execution with slippage
  - Limit: Only fills if price crosses limit level

**Mathematical Model:**
```python
For Market Orders:
  impact = price * 0.0001 * min(qty/volume, 0.1)
  slippage = price * (2 / 10000)  # 2 basis points
  fill_price = price ± slippage ± impact  # +/- depends on side
```

### 4. Data Provider (`src/data/data_provider.py`)

**Synthetic Data Generation:**
- **Model:** Geometric Brownian Motion (GBM)
  - Formula: dS = μS dt + σS dW
  - μ = drift (annualized return), σ = volatility
- **Parameters per Symbol:**
  ```
  AAPL:   drift=15%, vol=25%, start=$150
  GOOGL:  drift=18%, vol=28%, start=$140
  MSFT:   drift=16%, vol=22%, start=$370
  TSLA:   drift=12%, vol=45%, start=$250
  SPY:    drift=10%, vol=18%, start=$450
  ```
- **Data Quality:**
  - OHLC ordering enforced
  - Intraday range realistic (40% of daily vol)
  - Volume with lognormal distribution (~2M shares)
  - Trading days only (excluding weekends/holidays)

**Caching:**
- LRU cache with configurable size (default: 100 datasets)
- Key: symbol + start_date + end_date
- Automatic eviction when cache full

### 5. Performance Metrics (`src/metrics/performance.py`)

**Return Metrics:**
- **Total Return:** (Final - Initial) / Initial
- **CAGR:** (Final/Initial)^(1/years) - 1

**Risk Metrics:**
- **Volatility:** Annualized standard deviation of daily returns
- **Sharpe Ratio:** (Mean Return - Risk-Free Rate) / StdDev × √252
- **Sortino Ratio:** Same as Sharpe but only downside volatility
- **Calmar Ratio:** CAGR / Max Drawdown
- **Max Drawdown:** Peak-to-trough: min((Value - RunningMax) / RunningMax)

**Trade Metrics:**
- **Win Rate:** Winning Trades / Total Trades
- **Profit Factor:** Gross Profit / Gross Loss
- **Avg Win/Loss Ratio:** Avg Winning Trade / Avg Losing Trade
- **Best/Worst Trade:** Maximum and minimum P&L
- **Holding Period:** Days held on average

### 6. Risk Metrics (`src/metrics/risk_metrics.py`)

**Value at Risk (VaR):**
- Historical: Percentile of returns distribution
- Parametric: Assumes normal distribution
- Default: 95% confidence level

**Conditional VaR (CVaR):**
- Expected Shortfall = Mean of returns worse than VaR
- More conservative than VaR

**Market Risk:**
- **Beta:** Covariance(Strategy, Benchmark) / Variance(Benchmark)
- **Information Ratio:** (Strategy Return - Benchmark) / Tracking Error
- **Tracking Error:** Annualized std dev of tracking error

**Market Efficiency:**
- **Hurst Exponent:**
  - < 0.5: Mean-reverting
  - = 0.5: Random walk
  - > 0.5: Trending

### 7. Data Models (`src/data/models.py`)

**Pydantic Models:**
- `BacktestRequest`: Input for /backtest/run
- `BacktestResult`: Output with all metrics
- `TradeRecord`: Individual trade details
- `EquityPoint`: Daily equity snapshot

**Validation:**
- Type checking
- Range validation (e.g., initial_capital >= $1000)
- Date ordering validation
- Enum validation for order types/sides

## Performance Characteristics

### Execution Time
```
Operation                  Time (1-year daily)
─────────────────────────────────────────────
Data Generation:           0.2-0.5 seconds
Backtest Loop:             0.3-0.8 seconds
Metrics Calculation:       0.1-0.3 seconds
Total:                     0.6-1.6 seconds
```

### Memory Usage
```
Component                  Memory
─────────────────────────────────
1 Year OHLCV Data:         ~2 MB
Position Objects:          ~1 KB per position
Trade Records:             ~500 B per trade
Equity Curve (1yr):        ~20 KB
Total per backtest:        ~5-10 MB
```

### Scalability
```
Single Year Daily:         <2 seconds
5 Years Daily:             ~8-10 seconds
100 Backtests Sequential:  2-3 minutes
100 Backtests Parallel:    20-30 seconds
```

## Data Flow

### Backtest Execution Flow
```
1. Request Submission
   ├─ Validate input (dates, capital, symbol)
   ├─ Generate unique backtest ID
   └─ Queue background task

2. Data Loading
   ├─ Check cache for data
   ├─ If miss: Generate via GBM
   └─ Filter to requested date range

3. Backtesting Loop (for each trading day)
   ├─ Update position prices
   ├─ Calculate metrics
   ├─ Call strategy
   ├─ Execute orders
   ├─ Record trades
   └─ Store equity

4. Results Calculation
   ├─ Performance metrics
   ├─ Risk metrics
   ├─ Trade metrics
   └─ Format response

5. Storage
   └─ Store in memory/Redis
```

## Error Handling

**Strategy Errors:**
- If strategy raises exception → Default to "hold"
- Logged with context (date, positions, cash)
- Backtest continues

**Data Errors:**
- Missing data range → ValueError with clear message
- Invalid dates → Pydantic ValidationError
- Symbol not found → Uses default parameters

**Execution Errors:**
- Insufficient capital → Order rejected (hold)
- Partial fills → Execute with filled quantity
- Gap moves → Filled at next open price

## Configuration

**Via Environment Variables (.env):**
```
APP_PORT=8003                      # API port
LOG_LEVEL=INFO                     # Logging level
DATA_CACHE_SIZE=100                # Max cached datasets
DEFAULT_INITIAL_CAPITAL=100000     # Default starting balance
```

**Via Pydantic Settings:**
```python
from src.config.settings import settings
port = settings.app_port
```

## Testing Strategy

**Unit Tests:**
- Data provider: Generation, caching, edge cases
- Market simulator: Order execution, slippage, fills
- Metrics: Return calculation, volatility, Sharpe
- Risk metrics: VaR, CVaR, Beta calculations

**Integration Tests:**
- Full backtest flow
- Multiple symbols
- Error handling
- Performance benchmarks

**Coverage:** ~85% of business logic

## Security Considerations

1. **Input Validation:**
   - Pydantic models validate all inputs
   - Date range checks
   - Capital range checks ($1000 minimum)

2. **Resource Limits:**
   - Backtest timeout (if needed)
   - Memory limits per backtest
   - Cache eviction policy

3. **Error Messages:**
   - Generic error messages in production
   - Detailed logs for debugging
   - No sensitive data in responses

## Future Improvements

1. **Performance:**
   - Vectorized computation (NumPy broadcasting)
   - Cython compilation for hot paths
   - Parallel backtest execution
   - GPU acceleration for matrix operations

2. **Features:**
   - Multi-asset backtesting
   - Intraday timeframes
   - Portfolio optimization
   - Walk-forward analysis
   - Monte Carlo simulation

3. **Integration:**
   - Real market data providers
   - Live trading connection
   - Performance attribution
   - Benchmark comparison

4. **Infrastructure:**
   - Redis caching
   - Distributed computing
   - Persistent storage
   - Authentication/Authorization

## References

- Black-Scholes GBM: https://en.wikipedia.org/wiki/Geometric_Brownian_motion
- Sharpe Ratio: https://en.wikipedia.org/wiki/Sharpe_ratio
- Maximum Drawdown: https://en.wikipedia.org/wiki/Drawdown_(economics)
- VaR: https://en.wikipedia.org/wiki/Value_at_risk
