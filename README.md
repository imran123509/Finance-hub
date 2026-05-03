# Finance Trading Hub

## Production-Grade Algorithmic Trading Platform

A hedge-fund-grade, microservices-based trading platform supporting real-time algorithmic trading, backtesting, portfolio management, and live market data streaming.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js)                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐              │
│  │Dashboard │ │Strategies│ │Portfolio │ │Backtest  │              │
│  │  (Live)  │ │  Control │ │  Manager │ │  Engine  │              │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘              │
│       └─────────────┼───────────┼─────────────┘                    │
│                     │ WebSocket + REST                              │
└─────────────────────┼──────────────────────────────────────────────┘
                      │
┌─────────────────────┼──────────────────────────────────────────────┐
│              API GATEWAY (Node.js + Express)                       │
│  ┌──────┐ ┌────────────┐ ┌───────────┐ ┌─────────────┐           │
│  │ Auth │ │Rate Limiter│ │  Router   │ │  WebSocket  │           │
│  │(JWT) │ │            │ │           │ │   Server    │           │
│  └──────┘ └────────────┘ └───────────┘ └─────────────┘           │
└────────────────────────────────────────────────────────────────────┘
         │              │              │              │
┌────────┴───┐ ┌───────┴────┐ ┌──────┴─────┐ ┌─────┴──────┐
│  Market    │ │  Trading   │ │   Order    │ │ Portfolio  │
│   Data     │ │  Engine    │ │ Management │ │  Service   │
│  Service   │ │  (Python)  │ │  System    │ │            │
│  (Python)  │ │            │ │  (Node.js) │ │ (Node.js)  │
└─────┬──────┘ └─────┬──────┘ └─────┬──────┘ └─────┬──────┘
      │              │              │              │
┌─────┴──────────────┴──────────────┴──────────────┴──────┐
│                    MESSAGE BUS                           │
│  ┌──────────────┐           ┌──────────────┐            │
│  │    Kafka     │           │    Redis     │            │
│  │  (Events)    │           │  (Cache/PubSub)│          │
│  └──────────────┘           └──────────────┘            │
└─────────────────────────────────────────────────────────┘
                      │
         ┌────────────┴────────────┐
         │      PostgreSQL         │
         │  (Transactions, PnL,   │
         │   Portfolios, Orders)  │
         └─────────────────────────┘
```

---

## Tech Stack

| Layer       | Technology                          |
|-------------|-------------------------------------|
| Frontend    | Next.js 14, TailwindCSS, Recharts   |
| API Gateway | Node.js, Express, JWT, WebSocket    |
| Trading     | Python 3.11+, asyncio, NumPy, Pandas|
| Messaging   | Apache Kafka, Redis                 |
| Database    | PostgreSQL 15                       |
| Infra       | Docker, Kubernetes, Nginx           |

---

## Services

| Service              | Port  | Language | Description                        |
|----------------------|-------|----------|------------------------------------|
| API Gateway          | 3000  | Node.js  | Auth, routing, WebSocket           |
| Market Data Service  | 8001  | Python   | Price streaming, exchange adapters |
| Trading Engine       | 8002  | Python   | Strategy execution, risk mgmt     |
| Order Management     | 3001  | Node.js  | Order lifecycle, execution         |
| Portfolio Service    | 3002  | Node.js  | PnL tracking, holdings            |
| Backtesting Engine   | 8003  | Python   | Historical simulation, metrics    |
| Frontend Dashboard   | 3100  | Next.js  | Real-time trading UI              |

---

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for local dev)
- Python 3.11+ (for local dev)

### 1. Clone and setup environment
```bash
cp .env.example .env
# Edit .env with your configuration
```

### 2. Start with Docker Compose
```bash
docker-compose up -d
```

This starts all services including Kafka, Redis, PostgreSQL, and the application services.

### 3. Access the Dashboard
```
http://localhost:3100
```

### 4. Local Development (without Docker)

**Start infrastructure:**
```bash
docker-compose up -d kafka redis postgres
```

**Start Node.js services:**
```bash
cd services/api-gateway && npm install && npm run dev
cd services/order-management && npm install && npm run dev
cd services/portfolio-service && npm install && npm run dev
```

**Start Python services:**
```bash
cd services/market-data-service && pip install -r requirements.txt && python -m src.main
cd services/trading-engine && pip install -r requirements.txt && python -m src.main
cd services/backtesting-engine && pip install -r requirements.txt && python -m src.main
```

**Start Frontend:**
```bash
cd frontend && npm install && npm run dev
```

---

## Trading Strategies

### Built-in Strategies

1. **Mean Reversion** — Trades based on price deviation from moving averages
2. **Momentum** — Follows price trends using RSI and MACD signals
3. **Arbitrage** — Detects price discrepancies across venues

### Custom Strategies

Create a new strategy by extending `BaseStrategy`:

```python
from src.strategies.base_strategy import BaseStrategy

class MyStrategy(BaseStrategy):
    def __init__(self):
        super().__init__(name="my_strategy", version="1.0")

    async def on_market_data(self, data):
        signal = self.analyze(data)
        if signal.should_trade:
            await self.place_order(signal)

    async def analyze(self, data):
        # Your strategy logic here
        pass
```

---

## API Endpoints

### Authentication
- `POST /api/auth/login` — Login, returns JWT
- `POST /api/auth/register` — Register new user
- `POST /api/auth/refresh` — Refresh token

### Market Data
- `GET /api/market/quotes/:symbol` — Get current quote
- `GET /api/market/history/:symbol` — Historical OHLCV data
- `WS /ws/market` — Real-time price stream

### Trading
- `POST /api/trading/strategies/deploy` — Deploy a strategy
- `POST /api/trading/strategies/stop` — Stop a strategy
- `GET /api/trading/strategies/active` — List active strategies

### Orders
- `POST /api/orders` — Place an order
- `DELETE /api/orders/:id` — Cancel an order
- `GET /api/orders` — List orders
- `GET /api/orders/:id` — Order details

### Portfolio
- `GET /api/portfolio` — Current holdings
- `GET /api/portfolio/pnl` — Profit & Loss
- `GET /api/portfolio/risk` — Risk exposure

### Backtesting
- `POST /api/backtest/run` — Run a backtest
- `GET /api/backtest/results/:id` — Get results

---

## Environment Variables

```env
# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=trading_hub
POSTGRES_USER=trader
POSTGRES_PASSWORD=your_secure_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Kafka
KAFKA_BROKERS=localhost:9092

# JWT
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRY=24h

# Market Data
ALPHA_VANTAGE_API_KEY=your_api_key
MARKET_DATA_MODE=mock  # mock | live

# Trading
TRADING_MODE=paper  # paper | live
MAX_POSITION_SIZE=10000
STOP_LOSS_PCT=0.02
```

---

## Monitoring

- **Health checks**: Each service exposes `/health`
- **Metrics**: Prometheus-compatible metrics at `/metrics`
- **Logs**: Structured JSON logging with correlation IDs

---

## License

Proprietary — Internal use only.
