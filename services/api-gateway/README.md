# API Gateway - Finance Trading Hub

A production-grade Node.js API Gateway for a hedge-fund-grade Finance Trading Hub. Provides centralized authentication, request routing, rate limiting, and real-time WebSocket connections to downstream microservices.

## Features

- JWT-based authentication with refresh token support
- Rate limiting (100 req/min general, 20 req/min for trading endpoints)
- WebSocket server with Redis pub/sub integration for real-time updates
- Request validation and correlation IDs for tracing
- Structured JSON logging with Winston
- Graceful shutdown with proper resource cleanup
- Health check endpoints for monitoring
- Multi-stage Docker build with security best practices
- Kafka integration for event streaming
- PostgreSQL connection pooling
- Redis caching and pub/sub support
- CORS and security headers (Helmet)

## Quick Start

### Prerequisites

- Node.js 18+
- npm 9+
- PostgreSQL 12+
- Redis 6+
- Kafka 3+

### Installation

```bash
npm install
```

### Configuration

Copy `.env.example` to `.env` and update with your environment values:

```bash
cp .env.example .env
```

### Development

```bash
npm run dev
```

### Production

```bash
npm start
```

## API Endpoints

### Authentication

- `POST /auth/register` - Register new user
- `POST /auth/login` - Login and get tokens
- `POST /auth/refresh-token` - Refresh access token
- `POST /auth/logout` - Logout

### Market Data

- `GET /api/v1/market/data?symbol=AAPL` - Get current market data
- `GET /api/v1/market/historical` - Get historical data
- `GET /api/v1/market/stats?symbol=AAPL` - Get market statistics

### Trading

- `POST /api/v1/trading/execute` - Execute a trade
- `POST /api/v1/trading/simulate` - Simulate a trade

### Orders

- `POST /api/v1/orders` - Create an order
- `GET /api/v1/orders` - Get user's orders
- `GET /api/v1/orders/:orderId` - Get specific order
- `DELETE /api/v1/orders/:orderId` - Cancel an order

### Portfolio

- `GET /api/v1/portfolio` - Get portfolio overview
- `GET /api/v1/portfolio/metrics` - Get portfolio metrics
- `GET /api/v1/portfolio/history` - Get portfolio history

### Backtesting

- `POST /api/v1/backtests` - Create a backtest
- `GET /api/v1/backtests` - Get user's backtests
- `GET /api/v1/backtests/:backtestId` - Get specific backtest
- `GET /api/v1/backtests/:backtestId/results` - Get backtest results

### System

- `GET /health` - Health check (database, Redis, Kafka)
- `GET /ready` - Readiness check
- `GET /version` - API version info

## WebSocket

Connect to WebSocket with JWT token in query parameters:

```
ws://localhost:3000?token=<JWT_TOKEN>
```

### Subscribe to Channels

```json
{
  "type": "subscribe",
  "channel": "market-data:AAPL"
}
```

Available channels:
- `market-data` or `market-data:<SYMBOL>`
- `trades`
- `portfolio-updates`
- `alerts`
- `order-updates`

### Heartbeat

The server sends periodic ping messages. Respond with:

```json
{
  "type": "pong"
}
```

## Logging

All logs are structured JSON format. Log levels:
- `error` - Errors and failures
- `warn` - Warnings and unusual events
- `info` - General information
- `http` - HTTP requests
- `debug` - Debug information (development only)

Each log includes:
- `correlationId` - Request trace ID
- `timestamp` - ISO 8601 timestamp
- `level` - Log level
- `message` - Log message
- `service` - Service name
- Additional context fields

## Architecture

### Request Flow

```
Client Request
    ↓
Correlation ID Middleware
    ↓
Security (CORS, Helmet)
    ↓
Rate Limiter
    ↓
Authentication (if protected)
    ↓
Validation
    ↓
Controller/Proxy
    ↓
Downstream Service
    ↓
Response
```

### Real-Time Updates Flow

```
Downstream Service Event
    ↓
Kafka Topic / Redis Pub/Sub
    ↓
API Gateway Consumer
    ↓
Redis Broadcast
    ↓
WebSocket Subscribers
    ↓
Connected Clients
```

## Configuration Options

See `.env.example` for complete list:

- `JWT_SECRET` - Secret key for JWT signing
- `DB_*` - PostgreSQL connection details
- `REDIS_*` - Redis connection details
- `KAFKA_*` - Kafka broker configuration
- `*_SERVICE_URL` - Downstream service URLs
- `RATE_LIMIT_*` - Rate limiting configuration
- `LOG_LEVEL` - Logging level
- `WS_*` - WebSocket configuration

## Performance Tuning

- Adjust `DB_POOL_SIZE` based on concurrent connections (default: 20)
- Set `RATE_LIMIT_MAX_REQUESTS` based on expected traffic
- Configure `WS_MAX_CONNECTIONS` based on infrastructure
- Use `LOG_LEVEL=warn` in production to reduce I/O

## Monitoring

### Health Check

```bash
curl http://localhost:3000/health | jq .
```

Response includes:
- Database connectivity status
- Redis connectivity status
- Service uptime
- Overall health status

### WebSocket Stats

WebSocket server tracks:
- Total connected clients
- Active subscriptions by channel
- Client heartbeat status

## Docker

Build the image:

```bash
docker build -t finance-hub-api-gateway:1.0.0 .
```

Run the container:

```bash
docker run -p 3000:3000 \
  -e NODE_ENV=production \
  -e JWT_SECRET=your-secret \
  --env-file .env \
  finance-hub-api-gateway:1.0.0
```

## Development

### Running Tests

```bash
npm test
```

### Linting

```bash
npm run lint
```

## Graceful Shutdown

The server handles `SIGTERM` and `SIGINT` signals:

1. Stops accepting new connections
2. Closes WebSocket server
3. Closes database connections
4. Closes Redis connections
5. Closes Kafka connections
6. Exits with code 0

## Error Handling

API errors follow standard format:

```json
{
  "error": {
    "code": 400,
    "message": "Error message",
    "details": {}
  },
  "correlationId": "req-123-abc",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

## Security Considerations

- All passwords are hashed with bcryptjs (10 rounds)
- JWT tokens have expiration times
- Refresh tokens are stored in Redis and invalidated on logout
- Rate limiting prevents abuse
- Helmet adds security headers
- CORS validates origin
- All inputs are validated
- SQL injection prevention via parameterized queries

## License

MIT
