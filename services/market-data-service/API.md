# Market Data Service - API Documentation

## Overview

The Market Data Service provides a production-grade REST API for accessing real-time and historical market data. The service streams data from multiple sources and publishes events to Kafka and Redis for downstream consumption.

## Base URL

```
http://localhost:8000
```

## Authentication

Currently, no authentication is required. In production, add Bearer token authentication or API key validation.

## API Endpoints

### Health Check

#### GET /health

Returns the health status of the service.

**Response:**
```json
{
  "status": "healthy",
  "service": "market-data-service",
  "version": "1.0.0",
  "timestamp": "2024-04-09T10:30:00.000Z",
  "uptime_seconds": 3600.5
}
```

**Status Codes:**
- 200: Service is healthy
- 503: Service is not initialized

---

### Get Current Quote

#### GET /quotes/{symbol}

Returns the current market quote for a symbol.

**Parameters:**
- `symbol` (path): Stock symbol (e.g., "AAPL")

**Response:**
```json
{
  "symbol": "AAPL",
  "price": 175.50,
  "bid": 175.49,
  "ask": 175.51,
  "bid_size": 50000,
  "ask_size": 50000,
  "volume": 1000000,
  "timestamp": "2024-04-09T10:30:00.000Z",
  "previous_close": 174.50,
  "open_price": 174.75,
  "high": 176.00,
  "low": 174.50,
  "change": 1.00,
  "change_percent": 0.5729
}
```

**Status Codes:**
- 200: Quote retrieved successfully
- 400: Invalid symbol
- 500: Failed to retrieve quote
- 503: Adapter not initialized

**Example:**
```bash
curl http://localhost:8000/quotes/AAPL
```

---

### Get Multiple Quotes

#### POST /quotes

Returns current market quotes for multiple symbols.

**Query Parameters:**
- `symbols` (required): List of stock symbols (comma-separated or repeated)

**Response:**
```json
{
  "symbols": ["AAPL", "GOOGL", "MSFT"],
  "count": 3,
  "timestamp": "2024-04-09T10:30:00.000Z"
}
```

**Status Codes:**
- 200: Quotes retrieved successfully
- 400: Invalid request (no symbols, >100 symbols)
- 500: Failed to retrieve quotes
- 503: Adapter not initialized

**Example:**
```bash
curl -X POST "http://localhost:8000/quotes?symbols=AAPL&symbols=GOOGL&symbols=MSFT"
```

---

### Get Historical Data

#### POST /history/{symbol}

Returns historical OHLCV data for a symbol.

**Parameters:**
- `symbol` (path): Stock symbol
- `interval` (query): Time interval - "1m", "5m", "15m", "1h", "1d" (default), "1w", "1mo"
- `days` (query, optional): Number of days to retrieve
- `limit` (query, optional): Maximum number of records (default: 252)

**Response:**
```json
{
  "symbol": "AAPL",
  "interval": "1d",
  "candles": [
    {
      "timestamp": "2024-04-08T00:00:00.000Z",
      "open": 174.75,
      "high": 176.00,
      "low": 174.50,
      "close": 175.50,
      "volume": 2000000,
      "symbol": "AAPL"
    }
  ],
  "count": 1,
  "start_date": "2024-04-08T00:00:00.000Z",
  "end_date": "2024-04-08T00:00:00.000Z"
}
```

**Status Codes:**
- 200: Historical data retrieved
- 400: Invalid interval or parameters
- 404: No historical data found
- 500: Failed to retrieve data
- 503: Adapter not initialized

**Example:**
```bash
curl -X POST "http://localhost:8000/history/AAPL?interval=1d&days=30&limit=30"
```

---

### Get Available Symbols

#### GET /symbols

Returns the list of available symbols being tracked.

**Response:**
```json
[
  "AAPL",
  "GOOGL",
  "MSFT",
  "AMZN",
  "TSLA",
  "META",
  "NVDA",
  "JPM"
]
```

**Status Codes:**
- 200: Symbols retrieved
- 503: Service not initialized

**Example:**
```bash
curl http://localhost:8000/symbols
```

---

### Get Service Statistics

#### GET /stats

Returns current service statistics including uptime, event counts, and connection status.

**Response:**
```json
{
  "uptime_seconds": 3600.5,
  "streaming_active": true,
  "symbols_tracked": 8,
  "events_published": 10000,
  "kafka_connected": true,
  "redis_connected": true,
  "timestamp": "2024-04-09T10:30:00.000Z"
}
```

**Status Codes:**
- 200: Stats retrieved
- 503: Service not initialized

**Example:**
```bash
curl http://localhost:8000/stats
```

---

### Get Latest Quotes (Cached)

#### GET /latest-quotes

Returns all latest quotes from Redis cache (fast retrieval).

**Response:**
```json
{
  "quotes": {
    "AAPL": {
      "symbol": "AAPL",
      "price": 175.50,
      "bid": 175.49,
      "ask": 175.51,
      ...
    },
    "GOOGL": {
      ...
    }
  },
  "count": 8,
  "timestamp": "2024-04-09T10:30:00.000Z"
}
```

**Status Codes:**
- 200: Quotes retrieved from cache
- 500: Failed to retrieve cached quotes
- 503: Redis not available

**Example:**
```bash
curl http://localhost:8000/latest-quotes
```

---

## Data Models

### Quote

Represents the current market quote for a symbol.

```python
{
  "symbol": str,              # Stock symbol
  "price": float,             # Current price
  "bid": float,               # Best bid price
  "ask": float,               # Best ask price
  "bid_size": int,            # Bid size in shares
  "ask_size": int,            # Ask size in shares
  "volume": int,              # Trading volume
  "timestamp": datetime,      # Quote timestamp
  "previous_close": float,    # Previous close price
  "open_price": float,        # Today's open
  "high": float,              # Today's high
  "low": float,               # Today's low
  "change": float,            # Change from previous close
  "change_percent": float     # Percentage change
}
```

### OHLCV

Represents a candlestick with OHLCV data.

```python
{
  "timestamp": datetime,      # Candle timestamp
  "open": float,              # Open price
  "high": float,              # High price
  "low": float,               # Low price
  "close": float,             # Close price
  "volume": int,              # Trading volume
  "symbol": str               # Stock symbol
}
```

---

## Error Handling

All errors return a JSON response with the following structure:

```json
{
  "error": "Error message",
  "detail": "Additional details (only in development)",
  "timestamp": "2024-04-09T10:30:00.000Z"
}
```

**Common Error Codes:**
- 400: Bad request (invalid parameters)
- 404: Not found (symbol not found)
- 500: Internal server error
- 503: Service unavailable (adapter or dependencies not ready)

---

## Usage Examples

### Get Real-Time Quote

```bash
curl http://localhost:8000/quotes/AAPL | jq .
```

### Get Last 30 Days of Daily Data

```bash
curl -X POST \
  "http://localhost:8000/history/MSFT?interval=1d&days=30" | jq .
```

### Monitor Service Health

```bash
while true; do
  curl http://localhost:8000/health | jq .
  sleep 10
done
```

### Get All Cached Quotes

```bash
curl http://localhost:8000/latest-quotes | jq '.quotes | keys'
```

---

## Real-Time Streaming (WebSocket)

WebSocket support for real-time quote updates coming in v2.0.

For now, use Kafka or Redis pub/sub:

### Kafka Topic

Topic: `market-data`

Messages are published for every new quote with the structure:

```json
{
  "event_id": "uuid",
  "event_type": "quote",
  "symbol": "AAPL",
  "timestamp": "2024-04-09T10:30:00.000Z",
  "data": { ... quote data ... },
  "source": "market-data-service"
}
```

### Redis Pub/Sub Channels

- `market:quotes` - All quotes
- `market:{SYMBOL}` - Symbol-specific quotes (e.g., `market:AAPL`)
- `market:latest` - Hash containing latest quotes by symbol

---

## Rate Limiting

- No rate limiting currently implemented
- Each symbol can be queried independently
- Bulk requests limited to 100 symbols per request
- Historical data limited to 1 year (252 trading days)

---

## Configuration

See `.env.example` for all configuration options.

Key settings:
- `MODE`: Data source (mock, alphavantage, live)
- `STREAMING_INTERVAL`: Time between quotes in seconds
- `KAFKA_BROKERS`: Kafka broker addresses
- `REDIS_URL`: Redis connection URL

---

## OpenAPI Documentation

Interactive API documentation available at:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

---

## Support

For issues or feature requests, contact the Finance Trading Hub team.
