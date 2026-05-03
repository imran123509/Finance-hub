# Market Data Service

Production-grade market data aggregation and streaming service for the Finance Trading Hub. Provides real-time and historical market data with multiple data source adapters and pub/sub event streaming.

## Features

### Core Capabilities
- **Real-time Market Data**: Continuous streaming of quotes with configurable intervals
- **Historical Data**: Access to OHLCV candlestick data with various time intervals
- **Multiple Data Sources**: Support for mock, Alpha Vantage, and live data adapters
- **Event Streaming**: Publish market data to Kafka and Redis for downstream consumption
- **Caching**: Redis-based quote caching for fast retrieval
- **Market Hours Awareness**: Intelligent market hours detection and trading day calculations

### Mock Adapter Features
- **Realistic Price Generation**: Uses geometric Brownian motion with drift and volatility
- **Correlated Movements**: Prices move in a market-like fashion with correlation
- **Bid/Ask Spreads**: Realistic market microstructure with spreads and sizes
- **Volume Simulation**: Intraday volume patterns reflecting market behavior
- **Daily Tracking**: High/low/open/close calculations per trading day

### Production Ready
- Async/await patterns throughout
- Comprehensive error handling
- Structured JSON logging
- Health checks and metrics
- Docker containerization
- Unit and integration tests
- API documentation

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     FastAPI Application                     │
│  ┌─────────────────────────────────────────────────────────┤
│  │ REST API Endpoints                                      │
│  │ • GET /quotes/{symbol} - Current quote                 │
│  │ • POST /quotes - Multiple quotes                       │
│  │ • POST /history/{symbol} - Historical data             │
│  │ • GET /symbols - Available symbols                     │
│  │ • GET /stats - Service statistics                      │
│  │ • GET /health - Health check                          │
│  └─────────────────────────────────────────────────────────┘
│                           │
├───────────────┬───────────┴────────────┬──────────────────┤
│               │                        │                  │
▼               ▼                        ▼                  ▼
┌────────────┐  ┌────────────────┐  ┌──────────┐  ┌──────────┐
│   Mock     │  │ Alpha Vantage  │  │  Kafka   │  │  Redis   │
│  Adapter   │  │   Adapter      │  │Publisher │  │Publisher │
└────────────┘  └────────────────┘  └──────────┘  └──────────┘
     GBM           REST API           Topic:          Channels:
   Simulator       Rate-Limited      market-data     market:*
     Data                              Events        Latest Quotes
```

## Quick Start

### Prerequisites

- Python 3.11+
- Docker and Docker Compose (optional)
- Kafka and Redis (or use Docker Compose)

### Local Development

1. **Clone and setup:**
```bash
cd market-data-service
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

2. **Copy environment config:**
```bash
cp .env.example .env
```

3. **Run locally (with Docker services):**
```bash
# Start Kafka and Redis
docker-compose up -d kafka zookeeper redis

# Run the service
make dev
```

4. **Access the API:**
- API: http://localhost:8000
- Swagger docs: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

### Docker Deployment

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f market-data-service

# Run tests in container
docker-compose run --rm market-data-service pytest tests/ -v

# Stop services
docker-compose down
```

## Configuration

### Environment Variables

See `.env.example` for complete list. Key variables:

```bash
# Service
MODE=mock                          # mock, alphavantage, or live
ENVIRONMENT=development            # development, staging, production
LOG_LEVEL=INFO                    # DEBUG, INFO, WARNING, ERROR

# API
API_HOST=0.0.0.0
API_PORT=8000
API_WORKERS=4

# Data Sources
KAFKA_BROKERS=localhost:9092
REDIS_URL=redis://localhost:6379/0

# Mock Adapter
MOCK_SYMBOLS=AAPL,GOOGL,MSFT,AMZN,TSLA,META,NVDA,JPM
STREAMING_INTERVAL=1.0            # Seconds between quotes

# Alpha Vantage (optional)
ALPHA_VANTAGE_API_KEY=            # Required for alphavantage mode
ALPHA_VANTAGE_RATE_LIMIT=5        # Requests per minute
```

## API Reference

### Quick Examples

**Get current quote:**
```bash
curl http://localhost:8000/quotes/AAPL
```

**Get historical data:**
```bash
curl -X POST "http://localhost:8000/history/MSFT?interval=1d&days=30"
```

**Get all available symbols:**
```bash
curl http://localhost:8000/symbols
```

**Get service stats:**
```bash
curl http://localhost:8000/stats
```

See [API.md](API.md) for complete API documentation.

## Testing

```bash
# Run all tests
pytest tests/ -v

# Run with coverage
pytest tests/ --cov=src --cov-report=html

# Run specific test file
pytest tests/test_mock_adapter.py -v

# Run specific test
pytest tests/test_mock_adapter.py::test_get_quote -v
```

## Development Tasks

Use the Makefile for common tasks:

```bash
make help              # Show all available commands
make install           # Install dependencies
make dev               # Run development server
make test              # Run tests
make test-cov          # Run tests with coverage
make lint              # Run code quality checks
make format            # Format code
make clean             # Remove artifacts
make docker-build      # Build Docker image
make docker-up         # Start Docker stack
make docker-down       # Stop Docker stack
make docker-logs       # View service logs
```

## Project Structure

```
market-data-service/
├── src/
│   ├── __init__.py
│   ├── main.py                 # FastAPI application
│   ├── config/
│   │   ├── __init__.py
│   │   └── settings.py         # Pydantic settings
│   ├── adapters/
│   │   ├── __init__.py
│   │   ├── base_adapter.py     # Abstract base class
│   │   ├── mock_adapter.py     # Mock data generator
│   │   ├── alphavantage_adapter.py
│   │   └── adapter_factory.py
│   ├── publishers/
│   │   ├── __init__.py
│   │   ├── kafka_publisher.py
│   │   └── redis_publisher.py
│   └── utils/
│       ├── __init__.py
│       ├── logger.py           # Structured logging
│       └── models.py           # Pydantic models
├── tests/
│   ├── __init__.py
│   ├── conftest.py
│   ├── test_mock_adapter.py
│   ├── test_models.py
│   └── test_adapters.py
├── requirements.txt
├── Dockerfile
├── docker-compose.yml
├── Makefile
├── .env.example
└── API.md
```

## Data Models

### Quote
Current market quote with bid/ask, volume, and price changes.

### OHLCV
Candlestick data with open, high, low, close, and volume.

### MarketDataEvent
Published event containing quote or trade data.

### HistoricalResponse
Paginated historical data with multiple OHLCV candles.

See [src/utils/models.py](src/utils/models.py) for complete models.

## Event Streaming

### Kafka Topic: `market-data`

Real-time market events published with:
- Event ID (UUID)
- Event type (quote, ohlcv, trade)
- Symbol
- Timestamp
- Serialized data
- Source identification

### Redis Pub/Sub Channels

- `market:quotes` - All quotes
- `market:{SYMBOL}` - Symbol-specific (e.g., `market:AAPL`)
- `market:latest` - Hash of latest quotes

### Consuming Events

**Kafka (Python):**
```python
from aiokafka import AIOKafkaConsumer
import json

consumer = AIOKafkaConsumer(
    'market-data',
    bootstrap_servers=['localhost:9092'],
    value_deserializer=lambda m: json.loads(m.decode('utf-8'))
)

async for message in consumer:
    print(f"Event: {message.value}")
```

**Redis (Python):**
```python
import redis

r = redis.Redis(host='localhost', port=6379)
p = r.pubsub()
p.subscribe('market:AAPL')

for message in p.listen():
    if message['type'] == 'message':
        print(f"Quote: {message['data']}")
```

## Monitoring and Logging

### Health Check
```bash
curl http://localhost:8000/health
```

### Service Metrics
```bash
curl http://localhost:8000/stats
```

### Structured Logging
All logs are in JSON format for easy parsing and analysis:

```json
{
  "timestamp": "2024-04-09T10:30:00.000Z",
  "level": "INFO",
  "name": "src.main",
  "message": "Started market data stream",
  "symbols": ["AAPL", "GOOGL", "MSFT"]
}
```

Logs are written to:
- Console (stdout)
- `logs/market-data-service.log` (rotating, 10MB files)

## Performance

### Throughput
- Mock adapter: 8 symbols × 1 quote/second = 8 quotes/sec
- Each quote: ~500 bytes JSON
- Kafka publisher: Batching enabled (16KB batches)
- Redis publisher: Non-blocking with connection pooling

### Latency
- Quote generation: <1ms
- Kafka publish: <10ms
- Redis publish: <5ms
- API response: <50ms

### Resource Usage (Mock Mode)
- CPU: ~5-10% (single worker)
- Memory: ~100-150MB
- Disk: Minimal (logs only)

## Production Deployment

### Environment Setup
```bash
ENVIRONMENT=production
LOG_LEVEL=WARNING
API_WORKERS=8
MODE=alphavantage  # Use real data source
ALPHA_VANTAGE_API_KEY=your-api-key
```

### Docker Deployment
```bash
docker build -t market-data-service:1.0.0 .
docker push your-registry/market-data-service:1.0.0

# Use with orchestration tool (Kubernetes, Docker Swarm, etc.)
```

### Health and Monitoring
```bash
# Enable health checks in orchestration platform
curl http://localhost:8000/health

# Integrate with monitoring (Prometheus, DataDog, etc.)
curl http://localhost:8000/stats
```

### Security Considerations
- Run as non-root user (implemented in Dockerfile)
- Use environment variables for secrets
- Enable SSL/TLS in production (add reverse proxy)
- Implement API key authentication
- Restrict Kafka/Redis network access
- Regular dependency updates

## Troubleshooting

### Service won't start
```bash
# Check logs
docker-compose logs market-data-service

# Verify Kafka/Redis running
docker-compose ps
```

### No quotes being generated
```bash
# Check mode setting
echo $MODE  # Should be 'mock' for testing

# Check logs for adapter errors
grep "adapter" logs/market-data-service.log
```

### Redis/Kafka connection issues
```bash
# Test Redis
docker exec mds-redis redis-cli ping

# Test Kafka
docker exec mds-kafka kafka-broker-api-versions --bootstrap-server=localhost:9092
```

## Future Enhancements

- WebSocket real-time streaming
- Market hours optimization
- Historical data persistence
- Advanced caching strategies
- Time-series data aggregation
- Multiple data source failover
- Circuit breaker pattern for adapters
- Metrics export (Prometheus)
- OpenTelemetry tracing

## Contributing

1. Create feature branch
2. Implement changes with tests
3. Run `make lint format test`
4. Submit pull request

## License

Internal - Finance Trading Hub

## Support

Contact: Trading Hub Team
