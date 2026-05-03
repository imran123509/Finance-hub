# Portfolio Service Architecture

## Overview

The Portfolio Service is a production-grade microservice for managing hedge fund-style portfolios with real-time trade processing, risk analytics, and performance tracking.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Portfolio Service (Node.js)                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                  Express.js REST API                    │    │
│  │  /api/portfolio/:userId/...                             │    │
│  └─────────────────────────────────────────────────────────┘    │
│              │                    │                  │           │
│              ▼                    ▼                  ▼           │
│  ┌──────────────────┐  ┌──────────────────┐ ┌────────────────┐ │
│  │   Portfolio      │  │   Risk Service   │ │   Analytics    │ │
│  │   Service        │  │                  │ │   Service      │ │
│  │                  │  │ • Concentration │ │                │ │
│  │ • Trade exec     │  │ • Sector exp     │ │ • Returns      │ │
│  │ • Holdings mgmt  │  │ • Beta calc      │ │ • Sharpe/Sort  │ │
│  │ • PnL tracking   │  │ • VaR            │ │ • Win/Loss     │ │
│  │ • Valuation      │  │ • Max Drawdown   │ │ • Trade stats  │ │
│  └──────────────────┘  └──────────────────┘ └────────────────┘ │
│         │                       │                    │          │
│         └───────────┬───────────┴────────────────────┘          │
│                     ▼                                             │
│        ┌────────────────────────────┐                            │
│        │   Data Models              │                            │
│        │ • Holdings (CRUD)          │                            │
│        │ • Transactions (CRUD)      │                            │
│        │ • Portfolio Snapshots      │                            │
│        │ • Portfolio Metadata       │                            │
│        └────────────────────────────┘                            │
│                     │                                             │
└─────────────────────┼─────────────────────────────────────────────┘
                      │
         ┌────────────┼────────────┐
         │            │            │
         ▼            ▼            ▼
    ┌────────┐   ┌────────┐   ┌────────┐
    │ Postgres│   │ Redis  │   │ Kafka  │
    └────────┘   └────────┘   └────────┘
```

## Component Details

### Core Services

#### Portfolio Service (`src/services/portfolioService.js`)
- **Purpose**: Core portfolio operations and trade processing
- **Key Functions**:
  - `processTradeFill()`: Execute trade, update holdings, track PnL
  - `updateHoldingPrices()`: Update prices, recalculate metrics
  - `calculatePortfolioValue()`: Real-time portfolio valuation
  - `calculateTotalPnL()`: Combine realized + unrealized + fees
  - `getPortfolioSummary()`: Complete portfolio overview
  - `createDailySnapshot()`: Historical snapshot for trend analysis
  - `getPnLBreakdown()`: Period-based PnL reporting

**Trade Processing Flow**:
```
1. Kafka "trades" topic event received
2. Validate trade data
3. Create transaction record
4. Update holdings (BUY or SELL logic)
5. Publish portfolio update event
6. Update Redis cache
7. Check risk thresholds
```

#### Risk Service (`src/services/riskService.js`)
- **Purpose**: Calculate and monitor portfolio risk metrics
- **Key Metrics**:
  - **Concentration Risk**: % of portfolio in single holding
  - **Sector Exposure**: Breakdown by industry sector
  - **Beta**: Portfolio volatility vs market (1.0 = market neutral)
  - **VaR (Value at Risk)**: Max potential loss at confidence level
  - **Max Drawdown**: Largest peak-to-trough decline
  - **Risk Score**: Composite 0-100 risk rating

**Risk Calculations**:
```
Concentration = (holding_value / portfolio_value) * 100%

Beta = covariance(portfolio_returns, market_returns) / 
       variance(market_returns)

VaR = portfolio_value * percentile(historical_returns, 1-confidence)

MaxDrawdown = (peak_value - trough_value) / peak_value

RiskScore = 30 * (concentration/threshold) + 
           20 * abs(beta) + 
           30 * (drawdown%) + 
           20 * (var%)
```

**Risk Thresholds**:
- Max Concentration: 25% (configurable)
- Max Drawdown: 20% (configurable)
- VaR Confidence: 95% (configurable)

#### Analytics Service (`src/services/analyticsService.js`)
- **Purpose**: Performance analytics and strategy evaluation
- **Key Metrics**:
  - **Total Return**: Cumulative profit as % of initial capital
  - **Annualized Return**: Projected yearly return
  - **Sharpe Ratio**: Return per unit of volatility (higher = better)
  - **Sortino Ratio**: Return per unit of downside risk
  - **Win Rate**: % of profitable trades
  - **Profit Factor**: Win ratio / loss ratio
  - **Turnover**: Trading activity level

**Financial Formulas**:
```
TotalReturn = total_pnl / initial_capital

AnnualizedReturn = (1 + total_return) ^ (1 / years) - 1

SharpeRatio = (portfolio_return - risk_free_rate) / 
              portfolio_volatility

SortinoRatio = (portfolio_return - risk_free_rate) / 
               downside_deviation

WinRate = winning_trades / total_trades

ProfitFactor = sum(winning_trades) / abs(sum(losing_trades))
```

### Data Models

#### Holdings Model
- **Purpose**: Track current positions
- **Key Fields**:
  - `symbol`: Stock ticker
  - `quantity`: Shares held
  - `avg_cost`: Average purchase price
  - `current_price`: Latest market price
  - `unrealized_pnl`: Current profit/loss
- **Indexes**: user_id, symbol, updated_at

#### Transactions Model
- **Purpose**: Record all trades
- **Key Fields**:
  - `side`: BUY or SELL
  - `quantity`, `price`, `fees`
  - `realized_pnl`: Profit/loss when position closed
  - `strategy_id`: Link to trading strategy
- **Indexes**: user_id, symbol, created_at, strategy_id

#### Portfolio Model
- **Purpose**: Track portfolio snapshots and metadata
- **Key Tables**:
  - `portfolio_snapshots`: Daily valuations
  - `portfolio_metadata`: High-water marks, initial capital
- **Snapshot Fields**:
  - `total_value`: Portfolio valuation
  - `total_pnl`: Cumulative profit/loss
  - `total_return`: Return as percentage
  - `snapshot_date`: Date of snapshot

### Database Schema

```sql
-- Holdings: Current positions
holdings (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  symbol VARCHAR(10) NOT NULL,
  quantity DECIMAL,
  avg_cost DECIMAL,
  current_price DECIMAL,
  unrealized_pnl DECIMAL,
  updated_at TIMESTAMP,
  UNIQUE(user_id, symbol)
)
INDEX: (user_id, symbol, updated_at)

-- Transactions: Trade history
transactions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  symbol VARCHAR(10),
  side VARCHAR(4) {BUY|SELL},
  quantity DECIMAL,
  price DECIMAL,
  fees DECIMAL,
  realized_pnl DECIMAL,
  strategy_id VARCHAR(50),
  created_at TIMESTAMP
)
INDEX: (user_id, symbol, created_at, strategy_id)

-- Snapshots: Historical valuations
portfolio_snapshots (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  total_value DECIMAL,
  cash DECIMAL,
  invested DECIMAL,
  total_pnl DECIMAL,
  total_return DECIMAL,
  snapshot_date DATE,
  UNIQUE(user_id, snapshot_date)
)
INDEX: (user_id, snapshot_date)

-- Metadata: Portfolio configuration
portfolio_metadata (
  id UUID PRIMARY KEY,
  user_id UUID UNIQUE,
  initial_cash DECIMAL,
  high_water_mark DECIMAL,
  peak_date TIMESTAMP
)
```

## Integration Points

### Kafka Integration
- **Input Topic**: `trades` - receives execution events from execution service
- **Output Topics**: 
  - `portfolio-updates`: Notifies other services of portfolio changes
  - `risk-alerts`: High-priority risk threshold violations
- **Message Format**:
  ```json
  {
    "userId": "uuid",
    "symbol": "AAPL",
    "side": "BUY",
    "quantity": 100,
    "price": 150.25,
    "fees": 10,
    "timestamp": "2024-04-09T10:30:00Z"
  }
  ```

### Redis Cache
- **Purpose**: High-speed access to frequently requested data
- **Cache Keys**:
  - `portfolio:{userId}` - Current portfolio snapshot (300s TTL)
  - `risk:{userId}` - Risk metrics (300s TTL)
- **Usage**:
  - GET requests check cache first
  - Cache invalidated on trade execution or price update
  - Reduces database load significantly

### PostgreSQL
- **Purpose**: Persistent storage of portfolios and transactions
- **Read-Heavy**: Snapshots and transaction history
- **Write Operations**:
  - Trade execution (1-2 per minute per user)
  - Price updates (1-5 per minute per user)
  - Daily snapshots (1 per day per user)

## API Request Flow

```
Client Request
    │
    ▼
Express Middleware
├─ Helmet (Security headers)
├─ CORS (Cross-origin requests)
└─ JSON parser
    │
    ▼
Route Handler
    │
    ▼
Controller
    │
    ├─ Check Redis cache
    │  └─ If hit: Return cached data
    │
    ├─ If miss: Query Service
    │  │
    │  ├─ Fetch data from database
    │  ├─ Run calculations
    │  ├─ Update cache
    │  └─ Return data
    │
    └─ Format response
        │
        ▼
    Client Response
```

## Trade Processing Pipeline

```
1. KAFKA CONSUMER receives trade event
   └─ Input validation

2. PORTFOLIO SERVICE.processTradeFill()
   ├─ Create transaction record
   ├─ UPDATE HOLDINGS:
   │  ├─ BUY: Calculate new avg cost
   │  │  newAvgCost = (qty1*cost1 + qty2*cost2) / totalQty
   │  │  
   │  └─ SELL: Calculate realized PnL
   │     realizedPnL = qty * (sellPrice - avgCost) - fees
   │
   ├─ Update high-water mark
   ├─ PUBLISH portfolio-update to Kafka
   ├─ PUBLISH risk alerts if thresholds exceeded
   └─ Update Redis cache

3. BACKGROUND JOBS
   ├─ Daily snapshots (23:59:59)
   └─ Risk monitoring (on price updates)

4. API QUERIES access latest data
   ├─ Redis cache (300s TTL)
   └─ Database fallback
```

## Scalability Considerations

### Horizontal Scaling
- Stateless service design (no session storage)
- Database connection pooling (20 connections)
- Redis pub/sub for event broadcasting
- Kafka for event streaming

### Performance Optimization
- Database indexes on frequently queried columns
- Redis caching for hot data
- Batch price updates
- Lazy calculation of complex metrics

### Capacity Planning
- Holdings per user: Typically 10-100
- Daily transactions: 1-10 per user
- Snapshots retained: 365 days minimum
- Database growth: ~1MB per 1000 snapshots

## Monitoring & Observability

### Logging
- Winston logger with JSON format
- Separate error and application logs
- Request tracing via correlation IDs

### Health Checks
- `/health` endpoint returns service status
- Database connectivity test
- Redis connectivity test
- Kafka connectivity test

### Metrics to Monitor
- API response times (p50, p95, p99)
- Trade processing latency
- Cache hit/miss ratios
- Database query times
- Kafka consumer lag

## Error Handling

### Trade Execution Errors
- Insufficient holdings (reject SELL)
- Invalid symbol (reject trade)
- Database connectivity (retry with backoff)

### Calculation Errors
- Insufficient historical data (return partial metrics)
- Missing prices (skip VaR calculation)
- Invalid parameters (return 400 error)

### Recovery
- Automatic reconnection to Kafka
- Automatic reconnection to Redis
- Transaction rollback on database error
- Cache invalidation on failure

## Security

### Input Validation
- Symbol format validation
- Quantity/price range validation
- User ID validation

### Data Protection
- PostgreSQL with encrypted connections
- Redis with optional authentication
- Kafka SASL/SSL support
- Helmet security headers

### Access Control
- User-scoped data isolation
- No cross-user data access
- Production: Implement JWT authentication

## Deployment

### Docker
- Alpine Node.js 18 base image
- Health checks every 30 seconds
- Port 3002 exposed
- Logs mounted as volume

### Environment
- Development: Local PostgreSQL, Redis, Kafka
- Production: Managed services (RDS, ElastiCache, MSK)

### Startup Sequence
1. Initialize database (create tables)
2. Connect to Redis
3. Connect to Kafka (create topics if needed)
4. Subscribe to trade events
5. Start HTTP server
6. Schedule daily snapshot job

## Future Enhancements

- [ ] Portfolio optimization (Modern Portfolio Theory)
- [ ] Backtesting engine
- [ ] Risk factor decomposition
- [ ] Machine learning forecasting
- [ ] Options portfolio support
- [ ] Real-time alerts via WebSocket
- [ ] Multi-currency support
- [ ] Performance attribution analysis
