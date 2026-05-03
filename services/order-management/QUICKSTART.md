# Order Management System - Quick Start Guide

## 5-Minute Setup

### Prerequisites
- Node.js 18+
- PostgreSQL running locally
- Redis running locally
- Kafka running locally (or Docker)

### 1. Install & Configure (1 minute)
```bash
# Install dependencies
npm install

# Create .env from template
cp .env.example .env
```

### 2. Start Services (2 minutes)
```bash
# Terminal 1: PostgreSQL (if not running)
pg_ctl -D /usr/local/var/postgres start

# Terminal 2: Redis (if not running)
redis-server

# Terminal 3: Kafka (using Docker)
docker-compose up zookeeper kafka

# Terminal 4: OMS Service
npm run dev
```

Server will start on http://localhost:3001

### 3. Test the API (2 minutes)

#### Place an order:
```bash
curl -X POST http://localhost:3001/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "trader1",
    "symbol": "AAPL",
    "side": "BUY",
    "type": "MARKET",
    "quantity": 100
  }'
```

Copy the `id` from the response.

#### Get order details:
```bash
curl http://localhost:3001/orders/{order_id}
```

#### List user orders:
```bash
curl "http://localhost:3001/orders?userId=trader1"
```

#### Trigger execution:
```bash
curl -X POST http://localhost:3001/orders/execute-queue
```

#### Get order stats:
```bash
curl "http://localhost:3001/orders/stats?userId=trader1"
```

---

## Common Tasks

### Add New Symbol
Orders support any symbol - just use it in requests:
```json
{
  "symbol": "BTC",
  "symbol": "GOOGL",
  "symbol": "SPY"
}
```

### Change Trading Mode
Edit `.env`:
```
# Paper trading (simulated fills)
PAPER_TRADING_MODE=true

# Live trading (requires actual execution adapter)
PAPER_TRADING_MODE=false
```

### Adjust Risk Limits
Edit `.env`:
```
MAX_ORDER_SIZE=1000000      # $1M per order
MAX_POSITION_SIZE=5000000   # $5M per symbol
MAX_DAILY_LOSS=100000       # $100k daily
```

### View Logs
```bash
# Development
npm run dev  # logs to console

# Production
tail -f logs/combined.log
tail -f logs/error.log
```

### Run Tests
```bash
npm test
```

---

## Architecture at a Glance

```
REST API
  ↓
Express Server (3001)
  ↓
├─ PostgreSQL (orders, fills, audit)
├─ Redis (cache, events)
└─ Kafka (order/trade events)
  ↓
Execution Service
  ↓
Paper Trading Engine
  ↓
Fills & Updates
```

---

## Key Files

| File | Purpose |
|------|---------|
| `src/server.js` | Application entry point |
| `src/app.js` | Express app configuration |
| `src/config/` | Configuration files |
| `src/models/order.js` | Database operations |
| `src/services/orderService.js` | Business logic |
| `src/services/executionService.js` | Paper trading |
| `src/controllers/orderController.js` | API handlers |
| `src/routes/orders.js` | Route definitions |
| `src/utils/` | Infrastructure (logger, redis, kafka) |

---

## Debugging

### Check if services are running
```bash
# PostgreSQL
psql -U postgres -c "SELECT 1"

# Redis
redis-cli ping

# Kafka
docker exec kafka kafka-broker-api-versions --bootstrap-server localhost:9092

# OMS
curl http://localhost:3001/health
```

### Enable debug logging
```bash
# In .env
LOG_LEVEL=debug

# Then restart
npm run dev
```

### Watch database
```bash
# PostgreSQL
psql -U postgres -d order_management -c "SELECT COUNT(*) FROM orders;"
```

### Check Redis cache
```bash
redis-cli KEYS "order:*"
redis-cli GET "order:550e8400-e29b-41d4-a716-446655440000"
```

---

## Next Steps

1. **Read the API Documentation**: See `API.md` for complete endpoint reference
2. **Understand the Architecture**: See `ARCHITECTURE.md` for system design
3. **Setup Guide**: See `SETUP.md` for production deployment
4. **Add Authentication**: Implement Bearer token validation in Express middleware
5. **Connect Real Exchange**: Replace paper trading with actual broker API
6. **Add WebSocket**: Real-time order updates to clients
7. **Implement Risk Limits**: Add daily loss tracking, margin requirements

---

## Example Workflow

### 1. Place multiple orders
```bash
for i in {1..5}; do
  curl -X POST http://localhost:3001/orders \
    -H "Content-Type: application/json" \
    -d "{
      \"userId\": \"trader1\",
      \"symbol\": \"AAPL\",
      \"side\": \"$([ $((i % 2)) -eq 0 ] && echo 'BUY' || echo 'SELL')\",
      \"type\": \"MARKET\",
      \"quantity\": $((i * 10))
    }"
done
```

### 2. Check active orders
```bash
curl "http://localhost:3001/orders/active?userId=trader1"
```

### 3. Execute pending orders
```bash
curl -X POST http://localhost:3001/orders/execute-queue
```

### 4. Check order history
```bash
curl "http://localhost:3001/orders/history?userId=trader1&limit=10"
```

### 5. Get statistics
```bash
curl "http://localhost:3001/orders/stats?userId=trader1"
```

---

## Troubleshooting

**Error: "ECONNREFUSED" to PostgreSQL**
- Ensure PostgreSQL is running: `pg_ctl start -D /usr/local/var/postgres`

**Error: "ECONNREFUSED" to Redis**
- Ensure Redis is running: `redis-server`

**Error: "ECONNREFUSED" to Kafka**
- Start Kafka: `docker-compose up zookeeper kafka`

**Error: "Table does not exist"**
- Database schema auto-initializes on first run
- Restart the server to create tables

**Orders not being filled**
- Ensure execution scheduler is running (check logs)
- Run manual execution: `curl -X POST http://localhost:3001/orders/execute-queue`
- Check `PAPER_TRADING_MODE=true` in `.env`

---

## Performance Tips

1. **Enable Redis caching**: Significantly speeds up order retrieval
2. **Use pagination**: Limit=50 for list queries
3. **Index by user**: Most queries are user-specific
4. **Monitor queue depth**: Execute regularly to prevent backlog
5. **Batch fills**: Process orders in batches of 5-10

---

## Security Checklist

- [ ] Change default database password
- [ ] Enable PostgreSQL SSL in production
- [ ] Add API authentication (Bearer token, OAuth)
- [ ] Enable Redis password/TLS
- [ ] Use environment variables for secrets
- [ ] Run `npm audit` and fix vulnerabilities
- [ ] Configure firewall to restrict service access
- [ ] Enable audit logging

---

## Production Checklist

Before deploying to production:

- [ ] Update `.env` with production values
- [ ] Set `NODE_ENV=production`
- [ ] Set `LOG_LEVEL=info`
- [ ] Enable HTTPS/TLS
- [ ] Setup database backups
- [ ] Configure monitoring/alerts
- [ ] Scale horizontally with load balancer
- [ ] Setup CI/CD pipeline
- [ ] Document runbooks for operations
- [ ] Perform load testing

---

## Support & Resources

- **API Docs**: `API.md`
- **Architecture**: `ARCHITECTURE.md`
- **Setup Guide**: `SETUP.md`
- **Tests**: `tests/` directory
- **Logs**: `logs/` directory

---

## Quick Reference

```bash
# Install
npm install

# Configure
cp .env.example .env

# Start
npm run dev

# Test
npm test

# Docker
npm run docker:build
npm run docker:run

# Production
NODE_ENV=production npm start
```

Enjoy trading! 📈
