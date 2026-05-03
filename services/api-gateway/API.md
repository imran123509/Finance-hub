# API Gateway - Complete API Reference

## Base URL

```
HTTP: http://localhost:3000
WebSocket: ws://localhost:3000
```

## Authentication

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <JWT_TOKEN>
```

Tokens are obtained by calling the login endpoint and are valid for 24 hours. Use the refresh token to get a new access token without re-authenticating.

## Response Format

All responses follow a standard format:

### Success Response (2xx)

```json
{
  "data": {},
  "message": "Success",
  "correlationId": "req-123-abc",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### Error Response (4xx, 5xx)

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

## Authentication Endpoints

### Register User

Creates a new user account.

```
POST /auth/register
Content-Type: application/json
```

Request:
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "firstName": "John",
  "lastName": "Doe"
}
```

Response (201):
```json
{
  "message": "User registered successfully",
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "correlationId": "req-123-abc"
}
```

Error (409):
```json
{
  "error": {
    "code": 409,
    "message": "Email already registered"
  },
  "correlationId": "req-123-abc"
}
```

### Login

Authenticates user and returns tokens.

```
POST /auth/login
Content-Type: application/json
```

Request:
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```

Response (200):
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe"
  },
  "correlationId": "req-123-abc"
}
```

### Refresh Token

Get a new access token using refresh token.

```
POST /auth/refresh-token
Content-Type: application/json
```

Request:
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

Response (200):
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "correlationId": "req-123-abc"
}
```

### Logout

Invalidates current session.

```
POST /auth/logout
Authorization: Bearer <JWT_TOKEN>
```

Response (200):
```json
{
  "message": "Logged out successfully",
  "correlationId": "req-123-abc"
}
```

## Market Data Endpoints

All market data endpoints require authentication.

### Get Current Market Data

```
GET /api/v1/market/data?symbol=AAPL
Authorization: Bearer <JWT_TOKEN>
```

Query Parameters:
- `symbol` (required) - Stock symbol (e.g., AAPL, GOOGL)

Response (200):
```json
{
  "symbol": "AAPL",
  "price": 150.25,
  "change": 2.15,
  "changePercent": 1.45,
  "high": 152.30,
  "low": 148.90,
  "volume": 50000000,
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### Get Historical Data

```
GET /api/v1/market/historical?symbol=AAPL&startDate=2024-01-01&endDate=2024-01-15&interval=1d
Authorization: Bearer <JWT_TOKEN>
```

Query Parameters:
- `symbol` (required) - Stock symbol
- `startDate` (required) - Start date (ISO 8601)
- `endDate` (required) - End date (ISO 8601)
- `interval` (optional) - Time interval (1m, 5m, 15m, 1h, 1d) - default: 1d

Response (200):
```json
{
  "symbol": "AAPL",
  "interval": "1d",
  "data": [
    {
      "timestamp": "2024-01-01T00:00:00Z",
      "open": 145.50,
      "high": 148.30,
      "low": 145.00,
      "close": 147.85,
      "volume": 45000000
    }
  ]
}
```

### Get Market Statistics

```
GET /api/v1/market/stats?symbol=AAPL
Authorization: Bearer <JWT_TOKEN>
```

Query Parameters:
- `symbol` (required) - Stock symbol

Response (200):
```json
{
  "symbol": "AAPL",
  "pe_ratio": 28.5,
  "market_cap": 2800000000000,
  "dividend_yield": 0.45,
  "eps": 5.28,
  "52week_high": 198.50,
  "52week_low": 124.75,
  "avgVolume": 52000000
}
```

## Trading Endpoints

All trading endpoints require authentication and are rate-limited to 20 requests/minute per user.

### Execute Trade

```
POST /api/v1/trading/execute
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

Request:
```json
{
  "symbol": "AAPL",
  "quantity": 100,
  "orderType": "BUY",
  "price": 150.25,
  "timeInForce": "GTC"
}
```

Response (201):
```json
{
  "tradeId": "trade-123-abc",
  "symbol": "AAPL",
  "quantity": 100,
  "executedPrice": 150.25,
  "executedQuantity": 100,
  "status": "FILLED",
  "executedAt": "2024-01-15T10:30:05Z"
}
```

### Simulate Trade

```
POST /api/v1/trading/simulate
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

Request:
```json
{
  "symbol": "AAPL",
  "quantity": 100,
  "orderType": "BUY",
  "price": 150.25
}
```

Response (201):
```json
{
  "estimatedCost": 15025.00,
  "estimatedFee": 15.03,
  "estimatedTotal": 15040.03,
  "priceImpact": 0.05,
  "warning": null
}
```

## Order Management Endpoints

All order endpoints require authentication.

### Create Order

```
POST /api/v1/orders
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

Request:
```json
{
  "symbol": "AAPL",
  "quantity": 50,
  "orderType": "BUY",
  "price": 150.25,
  "timeInForce": "GTC"
}
```

Response (201):
```json
{
  "orderId": "order-123-abc",
  "symbol": "AAPL",
  "quantity": 50,
  "orderType": "BUY",
  "price": 150.25,
  "status": "PENDING",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

### Get All Orders

```
GET /api/v1/orders?status=PENDING&limit=10&offset=0
Authorization: Bearer <JWT_TOKEN>
```

Query Parameters:
- `status` (optional) - Filter by status (PENDING, FILLED, CANCELLED)
- `limit` (optional) - Number of orders to return (default: 10)
- `offset` (optional) - Offset for pagination (default: 0)

Response (200):
```json
{
  "orders": [
    {
      "orderId": "order-123-abc",
      "symbol": "AAPL",
      "quantity": 50,
      "orderType": "BUY",
      "price": 150.25,
      "status": "PENDING",
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "total": 1,
  "limit": 10,
  "offset": 0
}
```

### Get Order by ID

```
GET /api/v1/orders/{orderId}
Authorization: Bearer <JWT_TOKEN>
```

Path Parameters:
- `orderId` (required) - Order ID

Response (200):
```json
{
  "orderId": "order-123-abc",
  "symbol": "AAPL",
  "quantity": 50,
  "orderType": "BUY",
  "price": 150.25,
  "status": "FILLED",
  "executedPrice": 150.24,
  "executedQuantity": 50,
  "createdAt": "2024-01-15T10:30:00Z",
  "filledAt": "2024-01-15T10:30:15Z"
}
```

### Cancel Order

```
DELETE /api/v1/orders/{orderId}
Authorization: Bearer <JWT_TOKEN>
```

Path Parameters:
- `orderId` (required) - Order ID

Response (200):
```json
{
  "orderId": "order-123-abc",
  "status": "CANCELLED",
  "cancelledAt": "2024-01-15T10:35:00Z"
}
```

## Portfolio Endpoints

All portfolio endpoints require authentication.

### Get Portfolio

```
GET /api/v1/portfolio
Authorization: Bearer <JWT_TOKEN>
```

Response (200):
```json
{
  "accountValue": 250000.50,
  "cash": 50000.25,
  "investedValue": 200000.25,
  "positions": [
    {
      "symbol": "AAPL",
      "quantity": 100,
      "averageCost": 145.00,
      "currentPrice": 150.25,
      "value": 15025.00,
      "gainLoss": 525.00,
      "gainLossPercent": 3.62
    }
  ],
  "lastUpdated": "2024-01-15T10:30:00Z"
}
```

### Get Portfolio Metrics

```
GET /api/v1/portfolio/metrics
Authorization: Bearer <JWT_TOKEN>
```

Response (200):
```json
{
  "totalReturn": 0.05,
  "totalReturnPercent": 5.0,
  "ytdReturn": 0.08,
  "ytdReturnPercent": 8.0,
  "sharpeRatio": 1.25,
  "maxDrawdown": -0.15,
  "volatility": 0.18,
  "beta": 1.2,
  "alpha": 0.03
}
```

### Get Portfolio History

```
GET /api/v1/portfolio/history?startDate=2024-01-01&endDate=2024-01-15
Authorization: Bearer <JWT_TOKEN>
```

Query Parameters:
- `startDate` (required) - Start date (ISO 8601)
- `endDate` (required) - End date (ISO 8601)

Response (200):
```json
{
  "history": [
    {
      "date": "2024-01-15T00:00:00Z",
      "value": 250000.50,
      "return": 0.02
    }
  ]
}
```

## Backtesting Endpoints

All backtesting endpoints require authentication.

### Create Backtest

```
POST /api/v1/backtests
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

Request:
```json
{
  "name": "Moving Average Strategy",
  "strategy": "ma_crossover",
  "startDate": "2023-01-01",
  "endDate": "2024-01-15",
  "initialCapital": 100000,
  "parameters": {
    "shortMA": 20,
    "longMA": 50
  }
}
```

Response (201):
```json
{
  "backtestId": "backtest-123-abc",
  "name": "Moving Average Strategy",
  "status": "RUNNING",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

### Get All Backtests

```
GET /api/v1/backtests?limit=10&offset=0
Authorization: Bearer <JWT_TOKEN>
```

Query Parameters:
- `limit` (optional) - Number of backtests to return (default: 10)
- `offset` (optional) - Offset for pagination (default: 0)

Response (200):
```json
{
  "backtests": [
    {
      "backtestId": "backtest-123-abc",
      "name": "Moving Average Strategy",
      "status": "COMPLETED",
      "startDate": "2023-01-01",
      "endDate": "2024-01-15",
      "totalReturn": 0.25,
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "total": 1,
  "limit": 10,
  "offset": 0
}
```

### Get Backtest by ID

```
GET /api/v1/backtests/{backtestId}
Authorization: Bearer <JWT_TOKEN>
```

Path Parameters:
- `backtestId` (required) - Backtest ID

Response (200):
```json
{
  "backtestId": "backtest-123-abc",
  "name": "Moving Average Strategy",
  "strategy": "ma_crossover",
  "status": "COMPLETED",
  "startDate": "2023-01-01",
  "endDate": "2024-01-15",
  "initialCapital": 100000,
  "createdAt": "2024-01-15T10:30:00Z",
  "completedAt": "2024-01-15T12:30:00Z"
}
```

### Get Backtest Results

```
GET /api/v1/backtests/{backtestId}/results
Authorization: Bearer <JWT_TOKEN>
```

Path Parameters:
- `backtestId` (required) - Backtest ID

Response (200):
```json
{
  "backtestId": "backtest-123-abc",
  "results": {
    "totalReturn": 0.25,
    "annualizedReturn": 0.25,
    "sharpeRatio": 1.8,
    "maxDrawdown": -0.12,
    "winRate": 0.65,
    "profitFactor": 2.1,
    "trades": [
      {
        "entryDate": "2023-01-15",
        "exitDate": "2023-01-20",
        "entryPrice": 100,
        "exitPrice": 105,
        "return": 0.05
      }
    ]
  }
}
```

## System Endpoints

### Health Check

```
GET /health
```

Response (200):
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00Z",
  "services": {
    "database": {
      "healthy": true,
      "message": "Database connection successful"
    },
    "redis": {
      "healthy": true,
      "message": "Redis is healthy"
    }
  },
  "uptime": 3600.5,
  "correlationId": "req-123-abc"
}
```

### Readiness Check

```
GET /ready
```

Response (200):
```json
{
  "status": "ready",
  "timestamp": "2024-01-15T10:30:00Z",
  "correlationId": "req-123-abc"
}
```

### Version

```
GET /version
```

Response (200):
```json
{
  "name": "api-gateway",
  "version": "1.0.0",
  "environment": "production"
}
```

## Error Codes

Common error codes returned by the API:

- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `409` - Conflict (resource already exists)
- `429` - Too Many Requests (rate limit exceeded)
- `500` - Internal Server Error
- `502` - Bad Gateway (downstream service error)
- `503` - Service Unavailable

## Rate Limits

- General endpoints: 100 requests/minute per user
- Trading endpoints: 20 requests/minute per user
- Authentication endpoints: 5 attempts/15 minutes per email

Rate limit information is included in response headers:
- `X-RateLimit-Limit`
- `X-RateLimit-Remaining`
- `X-RateLimit-Reset`

## WebSocket Connection

Connect using:
```
ws://localhost:3000?token=<JWT_TOKEN>
```

### Message Format

All messages are JSON:
```json
{
  "type": "message_type",
  "channel": "channel_name",
  "data": {}
}
```

### Example: Subscribe to Market Data

```json
{
  "type": "subscribe",
  "channel": "market-data:AAPL"
}
```

### Example: Receive Market Update

```json
{
  "type": "message",
  "channel": "market-data:AAPL",
  "data": {
    "symbol": "AAPL",
    "price": 150.25,
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```
