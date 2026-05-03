# Quick Start Guide - Market Data Service

Get the Market Data Service running in minutes.

## Option 1: Docker Compose (Recommended)

Fastest way to run the complete stack with all dependencies.

```bash
# 1. Start all services
docker-compose up -d

# 2. Wait for services to be healthy
sleep 10
docker-compose ps

# 3. Test the API
curl http://localhost:8000/health
curl http://localhost:8000/quotes/AAPL
curl http://localhost:8000/symbols

# 4. View logs
docker-compose logs -f market-data-service

# 5. Stop services
docker-compose down
```

Access:
- API: http://localhost:8000
- Swagger Docs: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Option 2: Local Development

For development with hot reload.

```bash
# 1. Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Start external services (Kafka, Redis)
docker-compose up -d kafka zookeeper redis
sleep 5

# 4. Run development server
make dev

# Or manually:
uvicorn src.main:app --reload
```

The service will be available at http://localhost:8000

## Option 3: Docker Image Only

Run just the service image (requires external Kafka/Redis).

```bash
# Build image
docker build -t market-data-service:1.0.0 .

# Run container
docker run -p 8000:8000 \
  -e KAFKA_BROKERS=host.docker.internal:9092 \
  -e REDIS_URL=redis://host.docker.internal:6379/0 \
  -e MODE=mock \
  market-data-service:1.0.0
```

## Testing the Service

```bash
# Get current quote
curl http://localhost:8000/quotes/AAPL | jq .

# Get multiple quotes
curl -X POST "http://localhost:8000/quotes?symbols=AAPL&symbols=GOOGL&symbols=MSFT"

# Get historical data
curl -X POST "http://localhost:8000/history/MSFT?interval=1d&days=30&limit=10"

# Get available symbols
curl http://localhost:8000/symbols

# Get service stats
curl http://localhost:8000/stats

# Get all cached quotes
curl http://localhost:8000/latest-quotes
```

## Python Client Example

```python
import aiohttp
import asyncio
import json

async def get_quote():
    async with aiohttp.ClientSession() as session:
        async with session.get('http://localhost:8000/quotes/AAPL') as resp:
            quote = await resp.json()
            print(json.dumps(quote, indent=2, default=str))

asyncio.run(get_quote())
```

## Consuming Events from Kafka

```python
from aiokafka import AIOKafkaConsumer
import json
import asyncio

async def consume():
    consumer = AIOKafkaConsumer(
        'market-data',
        bootstrap_servers=['localhost:9092'],
        value_deserializer=lambda m: json.loads(m.decode('utf-8')),
        auto_offset_reset='earliest'
    )
    await consumer.start()
    try:
        async for msg in consumer:
            print(f"Event: {msg.value['symbol']} @ {msg.value['data']['price']}")
    finally:
        await consumer.stop()

asyncio.run(consume())
```

## Consuming Events from Redis

```python
import redis
import json

def consume():
    r = redis.Redis(host='localhost', port=6379, decode_responses=True)
    p = r.pubsub()
    p.subscribe('market:AAPL', 'market:GOOGL', 'market:MSFT')
    
    for message in p.listen():
        if message['type'] == 'message':
            quote = json.loads(message['data'])
            print(f"Quote: {quote['symbol']} @ {quote['price']}")

consume()
```

## Running Tests

```bash
# All tests
make test

# With coverage
make test-cov

# Specific test file
pytest tests/test_mock_adapter.py -v

# Watch mode (requires pytest-watch)
ptw tests/
```

## Configuration

Copy and edit `.env.example`:

```bash
cp .env.example .env
```

Key settings:
- `MODE=mock` - Use mock data generator (no API key needed)
- `MODE=alphavantage` - Use real Alpha Vantage API (requires API key)
- `STREAMING_INTERVAL=1.0` - Time between quotes in seconds
- `LOG_LEVEL=DEBUG` - Detailed logging for development

## Troubleshooting

### Port Already in Use
```bash
# Find process using port 8000
lsof -i :8000
# Or use different port
API_PORT=8001 make dev
```

### Redis Connection Error
```bash
# Start Redis container
docker run -d -p 6379:6379 redis:7-alpine

# Or skip Redis (quote caching won't work)
# Just Kafka still works
```

### Kafka Connection Error
```bash
# Start Kafka with Zookeeper
docker-compose up -d kafka zookeeper

# Verify Kafka is running
docker exec mds-kafka kafka-broker-api-versions --bootstrap-server=localhost:9092
```

### No Quotes Generated
- Check `MODE` environment variable is set to `mock`
- Check logs: `docker-compose logs market-data-service`
- Verify market hours (9:30 AM - 4:00 PM EST weekdays)

## Next Steps

1. Read [README.md](README.md) for complete documentation
2. Check [API.md](API.md) for API reference
3. Explore [examples/](examples/) directory for sample code
4. Set up your consumer/subscriber for market events
5. Deploy to production using Docker

## Documentation

- **README.md** - Complete documentation and architecture
- **API.md** - Detailed API reference
- **QUICKSTART.md** - This file

## Common Tasks

```bash
# Development
make dev                    # Run with auto-reload
make test                   # Run tests
make lint                   # Code quality checks
make format                 # Auto-format code

# Docker
make docker-up              # Start stack
make docker-down            # Stop stack
make docker-logs            # View logs
docker-compose exec market-data-service bash  # Shell access

# API
curl http://localhost:8000/docs  # Interactive docs

# Monitoring
curl http://localhost:8000/health
curl http://localhost:8000/stats
```

## Getting Help

1. Check logs: `docker-compose logs market-data-service`
2. Read README.md and API.md
3. Run tests: `make test`
4. Check environment variables: `.env.example`
