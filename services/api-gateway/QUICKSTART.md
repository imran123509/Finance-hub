# API Gateway - Quick Start Guide

Get the API Gateway up and running in 5 minutes.

## Prerequisites

- Docker and Docker Compose installed
- Node.js 18+ installed (for local development)
- npm 9+ installed

## Option 1: Run with Docker Compose (Recommended)

### 1. Start All Services

```bash
docker-compose up -d
```

This starts:
- PostgreSQL database
- Redis cache
- Kafka message broker
- API Gateway (auto-builds from Dockerfile)

### 2. Verify Services are Running

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "services": {
    "database": { "healthy": true },
    "redis": { "healthy": true }
  }
}
```

### 3. Register and Login

Register a user:
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123!",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

Login to get tokens:
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123!"
  }'
```

Save the `accessToken` for next steps.

### 4. Make API Request

```bash
export TOKEN="<accessToken from login response>"

curl http://localhost:3000/api/v1/market/data?symbol=AAPL \
  -H "Authorization: Bearer $TOKEN"
```

### 5. Connect WebSocket

```bash
# Install wscat if not already installed
npm install -g wscat

# Connect with token
wscat -c "ws://localhost:3000?token=$TOKEN"

# Subscribe to market data
{"type":"subscribe","channel":"market-data:AAPL"}

# Unsubscribe
{"type":"unsubscribe","channel":"market-data:AAPL"}
```

## Option 2: Run Locally Without Docker

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup External Services

Make sure these are running:
- PostgreSQL on localhost:5432
- Redis on localhost:6379
- Kafka on localhost:9092

Or modify `.env` to point to your services.

### 3. Create Environment File

```bash
cp .env.example .env
```

Edit `.env` with your settings.

### 4. Start Server

```bash
npm run dev
```

Output should show:
```
API Gateway server started
port: 3000
url: http://0.0.0.0:3000
websocketUrl: ws://0.0.0.0:3000
```

### 5. Use API

Follow steps 3-5 from Docker Compose section above.

## Stop Services

```bash
# If using Docker Compose
docker-compose down

# Or if running locally
# Press Ctrl+C in terminal
```

## Key Endpoints

### Authentication
- `POST /auth/register` - Create account
- `POST /auth/login` - Get tokens
- `POST /auth/refresh-token` - Refresh access token
- `POST /auth/logout` - Logout

### Market Data
- `GET /api/v1/market/data?symbol=AAPL` - Current price
- `GET /api/v1/market/historical?symbol=AAPL&startDate=2024-01-01&endDate=2024-01-15` - Historical data
- `GET /api/v1/market/stats?symbol=AAPL` - Statistics

### Orders
- `POST /api/v1/orders` - Create order
- `GET /api/v1/orders` - List orders
- `GET /api/v1/orders/{orderId}` - Get order
- `DELETE /api/v1/orders/{orderId}` - Cancel order

### Trading
- `POST /api/v1/trading/execute` - Execute trade
- `POST /api/v1/trading/simulate` - Simulate trade

### Portfolio
- `GET /api/v1/portfolio` - Get portfolio
- `GET /api/v1/portfolio/metrics` - Get metrics
- `GET /api/v1/portfolio/history` - Get history

### System
- `GET /health` - Health check
- `GET /ready` - Readiness check
- `GET /version` - API version

## Useful Commands

### Health Check
```bash
curl http://localhost:3000/health | jq .
```

### List Docker Containers
```bash
docker-compose ps
```

### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f api-gateway

# Local development
npm run dev
```

### Access PostgreSQL
```bash
docker-compose exec postgres psql -U postgres -d finance_hub
```

### Access Redis
```bash
docker-compose exec redis redis-cli
```

### Check Rate Limits
```bash
# Make requests and check headers
curl -v http://localhost:3000/api/v1/market/data?symbol=AAPL \
  -H "Authorization: Bearer $TOKEN" 2>&1 | grep "X-RateLimit"
```

## Example: Complete Trading Flow

```bash
# 1. Register
RESPONSE=$(curl -s -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "trader@example.com",
    "password": "TradePassword123!",
    "firstName": "Jane",
    "lastName": "Trader"
  }')

# 2. Login
LOGIN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "trader@example.com",
    "password": "TradePassword123!"
  }')

TOKEN=$(echo $LOGIN | jq -r '.accessToken')
echo "Token: $TOKEN"

# 3. Check market data
curl -s http://localhost:3000/api/v1/market/data?symbol=AAPL \
  -H "Authorization: Bearer $TOKEN" | jq .

# 4. Create order
curl -s -X POST http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "AAPL",
    "quantity": 10,
    "orderType": "BUY",
    "price": 150.25
  }' | jq .

# 5. Get portfolio
curl -s http://localhost:3000/api/v1/portfolio \
  -H "Authorization: Bearer $TOKEN" | jq .
```

## Troubleshooting

### Port Already in Use
```bash
# Find process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Database Connection Error
```bash
# Check if PostgreSQL is running
docker-compose ps postgres

# Check logs
docker-compose logs postgres
```

### Redis Connection Error
```bash
# Check if Redis is running
docker-compose ps redis

# Check logs
docker-compose logs redis
```

### Rebuild Docker Image
```bash
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

### Clear All Data and Start Fresh
```bash
docker-compose down -v
docker-compose up -d
```

## Next Steps

1. **Read the full README**: See `README.md` for comprehensive documentation
2. **Review API docs**: See `API.md` for complete API reference
3. **Development guide**: See `DEVELOPMENT.md` for development workflow
4. **Check tests**: See `tests/` directory for test examples

## Configuration

### Common Settings

Edit `.env` file:

```bash
# Change port
PORT=4000

# Change log level
LOG_LEVEL=debug

# Disable rate limiting (for testing)
ENABLE_RATE_LIMITING=false

# Change database
DB_HOST=your-db-host
DB_USER=your-db-user
DB_PASSWORD=your-db-password
```

## Performance Notes

- The server uses connection pooling for database
- Redis caches frequently accessed data
- WebSocket supports 10,000 concurrent connections
- Rate limiting prevents abuse
- All requests include correlation IDs for tracing

## Security

- Passwords hashed with bcryptjs (10 rounds)
- JWT tokens expire after 24 hours
- Refresh tokens expire after 7 days
- CORS restricts cross-origin requests
- Helmet adds security headers
- Rate limiting prevents brute force attacks

## Support

- Check logs: `docker-compose logs -f api-gateway`
- Review API docs: `API.md`
- Development guide: `DEVELOPMENT.md`
- Full README: `README.md`

Enjoy building with Finance Trading Hub API Gateway!
