# Portfolio Service

A production-grade Portfolio Service for the Finance Trading Hub, providing hedge-fund-grade portfolio management, risk analytics, and performance tracking.

## Features

- **Real-time Portfolio Management**: Consume trade events from Kafka and update holdings in real-time
- **Advanced Risk Metrics**: Concentration risk, sector exposure, Beta calculation, VaR, and max drawdown
- **Performance Analytics**: Sharpe ratio, Sortino ratio, win/loss ratios, and trade analysis
- **PnL Tracking**: Real-time and historical profit/loss calculations
- **Redis Caching**: High-performance caching for portfolio data
- **Kafka Integration**: Event-driven architecture for trade processing
- **Daily Snapshots**: Historical portfolio snapshots for trend analysis

## Architecture

### Database Schema

**Holdings Table**
- Tracks current positions: symbol, quantity, average cost, current price, unrealized PnL

**Transactions Table**
- Records all trades: side (BUY/SELL), quantity, price, fees, realized PnL

**Portfolio Snapshots Table**
- Daily portfolio valuations for historical analysis

**Portfolio Metadata Table**
- User portfolio configuration and high-water marks

### Services

**Portfolio Service**
- Trade execution and holdings updates
- Real-time PnL calculations
- Portfolio valuation and cash management

**Risk Service**
- Concentration risk analysis
- Sector exposure tracking
- Beta calculation
- Value at Risk (VaR) computation
- Maximum drawdown tracking

**Analytics Service**
- Total and annualized returns
- Sharpe and Sortino ratios
- Win/loss ratio analysis
- Best/worst trade identification
- Portfolio turnover calculation

## API Endpoints

### Portfolio Management

```bash
GET /api/portfolio/:userId
Returns current portfolio holdings and summary metrics

GET /api/portfolio/:userId/pnl?period=daily|weekly|monthly
Returns PnL breakdown by specified period

GET /api/portfolio/:userId/history?limit=365&offset=0
Returns historical portfolio values

GET /api/portfolio/:userId/transactions?limit=100&offset=0&symbol=AAPL
Returns transaction history with pagination
```

### Risk Analysis

```bash
GET /api/portfolio/:userId/risk
Returns comprehensive risk metrics

GET /api/portfolio/:userId/concentration
Returns concentration risk details

GET /api/portfolio/:userId/sector
Returns sector exposure analysis

GET /api/portfolio/:userId/drawdown?days=252
Returns maximum drawdown analysis
```

### Performance Analytics

```bash
GET /api/portfolio/:userId/analytics
Returns performance analytics including Sharpe/Sortino ratios
```

### Price Updates

```bash
POST /api/portfolio/:userId/prices
Body: { "priceMap": { "AAPL": 155.50, "MSFT": 320.00 } }
Updates holding prices and recalculates PnL
```

## Financial Calculations

### Average Cost Calculation
```
newAvgCost = (currentQty * currentAvgCost + newQty * newPrice) / totalQty
```

### Unrealized PnL
```
unrealizedPnL = quantity * (currentPrice - avgCost)
```

### Realized PnL (on SELL)
```
realizedPnL = quantity * (sellPrice - avgCost) - fees
```

### Sharpe Ratio
```
sharpeRatio = (annualizedReturn - riskFreeRate) / annualizedVolatility
```

### Sortino Ratio
```
sortinoRatio = (annualizedReturn - riskFreeRate) / downsideDeviation
```

### Beta
```
beta = covariance(portfolioReturns, marketReturns) / variance(marketReturns)
```

### Value at Risk (VaR)
Historical method at specified confidence level (default 95%)

### Maximum Drawdown
```
maxDrawdown = (peakValue - troughValue) / peakValue
```

## Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- Redis 6+
- Kafka 2.8+

### Installation

```bash
# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Initialize database
npm run migrate

# Start the service
npm start

# Development mode with watch
npm run dev
```

### Configuration

Edit `.env` file with your infrastructure details:

```env
PORT=3002
NODE_ENV=development

# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=finance_hub
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Kafka
KAFKA_BROKERS=localhost:9092

# Risk Configuration
RISK_MAX_CONCENTRATION=0.25  # 25% max in single holding
RISK_MAX_DRAWDOWN=0.20       # 20% max drawdown
RISK_VAR_CONFIDENCE=0.95     # 95% confidence VaR
```

## Docker Deployment

```bash
# Build image
docker build -t portfolio-service:latest .

# Run container
docker run -d \
  --name portfolio-service \
  -p 3002:3002 \
  --env-file .env \
  --network finance-hub-network \
  portfolio-service:latest
```

## Kafka Topics

### Consumed
- **trades**: Trade execution events
  ```json
  {
    "userId": "uuid",
    "symbol": "AAPL",
    "side": "BUY",
    "quantity": 100,
    "price": 150.25,
    "fees": 10,
    "strategyId": "test-strategy"
  }
  ```

### Published
- **portfolio-updates**: Portfolio change events
- **risk-alerts**: Risk threshold violation alerts

## Examples

### Get Portfolio Summary
```bash
curl http://localhost:3002/api/portfolio/user-123
```

### Get Risk Metrics
```bash
curl http://localhost:3002/api/portfolio/user-123/risk
```

### Update Prices
```bash
curl -X POST http://localhost:3002/api/portfolio/user-123/prices \
  -H "Content-Type: application/json" \
  -d '{
    "priceMap": {
      "AAPL": 155.50,
      "MSFT": 320.00
    }
  }'
```

### Get Performance Analytics
```bash
curl http://localhost:3002/api/portfolio/user-123/analytics
```

## Performance Considerations

- Holdings and transactions are indexed by user_id and symbol for fast queries
- Portfolio data is cached in Redis with 5-minute TTL
- Risk metrics are recalculated on price updates
- Historical analysis uses date-based snapshots
- Kafka consumer processes trades asynchronously

## Testing

```bash
npm test
```

## Monitoring

The service logs to:
- `logs/all.log` - All events
- `logs/error.log` - Errors only

Health check endpoint:
```bash
curl http://localhost:3002/health
```

## Production Deployment

1. Use managed PostgreSQL and Redis services
2. Configure Kafka with proper replication factor
3. Set up monitoring and alerting
4. Enable database backups
5. Configure horizontal scaling with load balancer
6. Set up circuit breakers for external services
7. Implement rate limiting on API endpoints
8. Use SSL/TLS for all connections

## License

ISC
