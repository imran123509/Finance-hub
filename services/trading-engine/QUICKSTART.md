# Trading Engine Quick Start Guide

## Installation

### Prerequisites
- Python 3.11+
- Kafka broker (default: localhost:9092)
- Redis instance (default: localhost:6379)
- Order Management System running (default: http://localhost:3001)

### Setup
```bash
# Navigate to trading engine directory
cd services/trading-engine

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy environment template
cp .env.example .env

# Edit .env with your settings (optional, defaults provided)
```

## Running the Engine

### Local Development
```bash
# Start the trading engine
python -m uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

The engine will be available at `http://localhost:8000`

### With Docker
```bash
# Build image
docker build -t trading-engine:latest .

# Run container
docker run -p 8000:8000 \
  -e KAFKA_BOOTSTRAP_SERVERS=kafka:9092 \
  -e REDIS_HOST=redis \
  trading-engine:latest
```

## API Quick Reference

### 1. Health Check
```bash
curl http://localhost:8000/health
```

### 2. Deploy Mean Reversion Strategy
```bash
curl -X POST http://localhost:8000/strategies/deploy \
  -H "Content-Type: application/json" \
  -d '{
    "strategy_id": "mean-reversion-1",
    "strategy_type": "mean_reversion",
    "symbols": ["AAPL", "MSFT", "GOOGL"],
    "enabled": true,
    "parameters": {
      "lookback_period": 20,
      "entry_threshold": 2.0,
      "exit_threshold": 0.5
    },
    "risk_params": {
      "max_position_size": 50000,
      "stop_loss_pct": 5.0
    },
    "created_at": "2026-04-09T00:00:00Z",
    "updated_at": "2026-04-09T00:00:00Z"
  }'
```

### 3. Deploy Momentum Strategy
```bash
curl -X POST http://localhost:8000/strategies/deploy \
  -H "Content-Type: application/json" \
  -d '{
    "strategy_id": "momentum-1",
    "strategy_type": "momentum",
    "symbols": ["TSLA", "NVDA"],
    "enabled": true,
    "parameters": {
      "rsi_period": 14,
      "rsi_oversold": 30,
      "rsi_overbought": 70,
      "macd_fast": 12,
      "macd_slow": 26
    },
    "created_at": "2026-04-09T00:00:00Z",
    "updated_at": "2026-04-09T00:00:00Z"
  }'
```

### 4. Deploy Statistical Arbitrage
```bash
curl -X POST http://localhost:8000/strategies/deploy \
  -H "Content-Type: application/json" \
  -d '{
    "strategy_id": "arbitrage-1",
    "strategy_type": "statistical_arbitrage",
    "symbols": ["AAPL", "MSFT", "GOOGL", "META"],
    "enabled": true,
    "parameters": {
      "lookback_period": 60,
      "entry_threshold": 2.0,
      "exit_threshold": 0.5
    },
    "created_at": "2026-04-09T00:00:00Z",
    "updated_at": "2026-04-09T00:00:00Z"
  }'
```

### 5. Get Active Strategies
```bash
curl http://localhost:8000/strategies/active
```

### 6. Get Strategy Status
```bash
curl http://localhost:8000/strategies/mean-reversion-1
```

### 7. Get Strategy Performance
```bash
curl http://localhost:8000/strategies/mean-reversion-1/performance
```

### 8. Get All Performance
```bash
curl http://localhost:8000/performance/all
```

### 9. Get Risk Status
```bash
curl http://localhost:8000/risk/status
```

### 10. Get Open Positions
```bash
curl http://localhost:8000/positions
```

### 11. Stop Strategy
```bash
curl -X POST http://localhost:8000/strategies/stop \
  -H "Content-Type: application/json" \
  -d '{"strategy_id": "mean-reversion-1"}'
```

## Testing

### Run All Tests
```bash
pytest tests/ -v
```

### Run Specific Tests
```bash
# Test indicators
pytest tests/test_indicators.py -v

# Test risk manager
pytest tests/test_risk_manager.py -v

# Test strategies
pytest tests/test_strategies.py -v

# Test position tracker
pytest tests/test_position_tracker.py -v
```

## Sending Market Data via Kafka

The trading engine listens for market data on the Kafka topic `market-data`. Send data in this format:

```json
{
  "symbol": "AAPL",
  "timestamp": "2026-04-09T14:30:00Z",
  "price": 150.25,
  "volume": 50000000,
  "high": 151.50,
  "low": 149.75,
  "open": 149.50,
  "close": 150.25,
  "vwap": 150.10
}
```

### Using Kafka CLI (if installed)
```bash
# Publish single message
kafka-console-producer --broker-list localhost:9092 \
  --topic market-data

# Then paste JSON and press Enter
```

### Using Python
```python
from aiokafka import AIOKafkaProducer
import json
import asyncio

async def send_market_data():
    producer = AIOKafkaProducer(bootstrap_servers='localhost:9092')
    await producer.start()
    
    market_data = {
        "symbol": "AAPL",
        "timestamp": "2026-04-09T14:30:00Z",
        "price": 150.25,
        "volume": 50000000,
        "high": 151.50,
        "low": 149.75,
        "open": 149.50,
        "close": 150.25,
        "vwap": 150.10
    }
    
    await producer.send_and_wait(
        "market-data",
        json.dumps(market_data).encode()
    )
    await producer.stop()

asyncio.run(send_market_data())
```

## Configuration

Edit `.env` to customize:

```bash
# Kafka Settings
KAFKA_BOOTSTRAP_SERVERS=localhost:9092
KAFKA_MARKET_DATA_TOPIC=market-data
KAFKA_TRADES_TOPIC=trades

# Redis Settings
REDIS_HOST=localhost
REDIS_PORT=6379

# Risk Limits (in dollars)
RISK_MAX_POSITION_SIZE=100000
RISK_MAX_GROSS_EXPOSURE=500000
RISK_MAX_NET_EXPOSURE=300000
RISK_MAX_DRAWDOWN_PCT=20

# Stop Loss Default
RISK_STOP_LOSS_PCT=5

# Kelly Criterion
RISK_KELLY_FRACTION=0.25

# OMS
OMS_URL=http://localhost:3001
OMS_TIMEOUT=30

# Application
LOG_LEVEL=INFO
```

## Architecture Diagram

```
Market Data (Kafka)
    ↓
[Execution Engine]
    ↓
[Strategy Manager]
├── Mean Reversion Strategy
├── Momentum Strategy
└── Statistical Arbitrage Strategy
    ↓
[Risk Manager]
├── Position Sizing
├── Stop Loss / Take Profit
└── Circuit Breaker
    ↓
[Trade Execution]
    ↓
[OMS] (Order Management System)
    ↓
[Trade Events] → Kafka + Redis
```

## Monitoring

### Health Status
```bash
curl http://localhost:8000/health | jq
```

### Overall Status
```bash
curl http://localhost:8000/status | jq
```

### Live Logs
```bash
# If running with Docker
docker logs -f trading-engine

# If running locally
# Check console output
```

## Troubleshooting

### Kafka Connection Failed
- Ensure Kafka is running on configured host:port
- Check `KAFKA_BOOTSTRAP_SERVERS` in .env

### Redis Connection Failed
- Ensure Redis is running on configured host:port
- Check `REDIS_HOST` and `REDIS_PORT` in .env

### OMS Connection Failed
- Ensure OMS is running on configured URL
- Check `OMS_URL` in .env

### No Signals Generated
- Verify market data is flowing through Kafka topic
- Check strategy symbols match market data symbols
- Ensure strategy has enough data (depends on lookback period)

### Strategies Not Executing Orders
- Check risk status - circuit breaker may be active
- Verify position limits haven't been exceeded
- Check OMS is accepting orders

## Advanced Usage

### Custom Strategies
Extend `BaseStrategy` to create custom strategies:

```python
from src.strategies.base_strategy import BaseStrategy

class CustomStrategy(BaseStrategy):
    def __init__(self, strategy_id, symbols, **kwargs):
        super().__init__(strategy_id, "custom", symbols, **kwargs)
    
    async def on_market_data(self, market_data):
        # Your implementation
        pass
    
    async def calculate_signal(self, symbol, data):
        # Return Signal or None
        pass
```

### Position Management
Access positions programmatically:

```python
# Get all positions
positions = execution_engine.risk_manager.position_tracker.get_all_positions()

# Get strategy positions
strategy_positions = execution_engine.risk_manager.position_tracker.get_positions_by_strategy("mean-reversion-1")

# Get exposure
gross_exposure = execution_engine.risk_manager.position_tracker.get_gross_exposure()
net_exposure = execution_engine.risk_manager.position_tracker.get_net_exposure()
```

## Performance Tips

1. **Indicator Calculation**: NumPy is fast, but keep history window reasonable (100-200 candles)
2. **Strategy Count**: Scale to 100+ strategies on single instance
3. **Symbol Count**: Each strategy can handle 1000+ symbols
4. **Kafka Partitioning**: Use multiple partitions for parallel processing
5. **Redis Optimization**: Use Redis cluster for distributed deployments

## Next Steps

1. **Deploy your first strategy** using the REST API
2. **Send market data** through Kafka
3. **Monitor performance** via `/performance/all` endpoint
4. **Adjust parameters** based on backtest results
5. **Scale deployment** using Docker/Kubernetes

## Documentation

See `TRADING_ENGINE.md` for comprehensive documentation including:
- Detailed API reference
- Strategy implementation guide
- Risk management details
- Testing framework
- Deployment options
