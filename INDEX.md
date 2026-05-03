# Finance Trading Hub - Infrastructure & Deployment Index

## Overview

Complete hedge-fund-grade infrastructure and deployment layer for the Finance Trading Hub platform.

**Created**: April 9, 2026  
**Status**: Production Ready  
**Total Files**: 26 primary infrastructure files

---

## Quick Navigation

### Getting Started
1. **[INFRASTRUCTURE_GUIDE.md](INFRASTRUCTURE_GUIDE.md)** - Complete setup and deployment guide
2. **[.env.example](.env.example)** - Configuration template (copy to .env)
3. **[infrastructure/scripts/setup.sh](infrastructure/scripts/setup.sh)** - Automated setup

### Docker Compose
- **[docker-compose.yml](docker-compose.yml)** - Production configuration (11 services)
- **[docker-compose.dev.yml](docker-compose.dev.yml)** - Development overrides

### Kubernetes
- **[infrastructure/k8s/](infrastructure/k8s/)** - All Kubernetes manifests
  - `namespace.yaml` - Namespace definition
  - `*-deployment.yaml` - 7 service deployments with HPA
  - `*-statefulset.yaml` - 3 stateful services (Kafka, Redis, PostgreSQL)
  - `configmap.yaml` - Shared configuration
  - `secrets.yaml` - Secrets template
  - `ingress.yaml` - Ingress with TLS

### Database
- **[infrastructure/docker/postgres-init.sql](infrastructure/docker/postgres-init.sql)** - Database schema (11 tables)

### Monitoring
- **[infrastructure/monitoring/prometheus.yml](infrastructure/monitoring/prometheus.yml)** - Prometheus configuration
- **[infrastructure/monitoring/docker-compose.monitoring.yml](infrastructure/monitoring/docker-compose.monitoring.yml)** - Monitoring stack

### Shared Libraries
- **[shared/events/event-types.js](shared/events/event-types.js)** - 60+ event type definitions
- **[shared/config/kafka-topics.js](shared/config/kafka-topics.js)** - 19 Kafka topic configurations

---

## Architecture Overview

### Services (11 Total)

**Infrastructure:**
- Zookeeper (port 2181)
- Kafka (port 9092)
- Redis (port 6379)
- PostgreSQL (port 5432)

**Application:**
- API Gateway (port 3000)
- Market Data Service (port 8001)
- Trading Engine (port 8002)
- Order Management (port 3001)
- Portfolio Service (port 3002)
- Backtesting Engine (port 8003)
- Frontend (port 3100)

### Key Features

- **Event-Driven**: 19 Kafka topics, 60+ event types
- **Database**: 11 tables, 20+ indexes, UUID primary keys
- **Kubernetes**: HPA, PDB, RBAC, Network Policies
- **Monitoring**: Prometheus + Grafana + AlertManager
- **Security**: TLS, secrets management, non-root containers
- **Auto-Scaling**: HPA configured for all services
- **High Availability**: Multi-replica deployments, service health checks

---

## File Structure

```
finance-trading-hub/
├── docker-compose.yml                 # Production configuration
├── docker-compose.dev.yml             # Development overrides
├── .env.example                       # Environment template
├── INFRASTRUCTURE_GUIDE.md            # Complete documentation
├── INDEX.md                           # This file
├── FILES_CREATED.txt                  # File manifest
│
├── infrastructure/
│   ├── docker/
│   │   └── postgres-init.sql          # Database schema
│   ├── k8s/                           # Kubernetes manifests
│   │   ├── namespace.yaml
│   │   ├── api-gateway-deployment.yaml
│   │   ├── market-data-deployment.yaml
│   │   ├── trading-engine-deployment.yaml
│   │   ├── order-management-deployment.yaml
│   │   ├── portfolio-deployment.yaml
│   │   ├── backtesting-deployment.yaml
│   │   ├── frontend-deployment.yaml
│   │   ├── kafka-statefulset.yaml
│   │   ├── redis-deployment.yaml
│   │   ├── postgres-statefulset.yaml
│   │   ├── configmap.yaml
│   │   ├── secrets.yaml
│   │   └── ingress.yaml
│   ├── monitoring/
│   │   ├── prometheus.yml
│   │   └── docker-compose.monitoring.yml
│   └── scripts/
│       ├── setup.sh
│       └── teardown.sh
│
└── shared/
    ├── events/
    │   └── event-types.js
    └── config/
        └── kafka-topics.js
```

---

## Quick Start

### Docker Compose (5 minutes)

```bash
# 1. Setup environment
cp .env.example .env
# Edit .env with your settings

# 2. Run setup script
chmod +x infrastructure/scripts/setup.sh
./infrastructure/scripts/setup.sh

# 3. Access application
# Frontend: http://localhost:3100
# API: http://localhost:3000
```

### Kubernetes (10 minutes)

```bash
# 1. Create namespace
kubectl apply -f infrastructure/k8s/namespace.yaml

# 2. Update secrets
# Edit infrastructure/k8s/secrets.yaml with real values
kubectl apply -f infrastructure/k8s/secrets.yaml

# 3. Deploy all manifests
kubectl apply -f infrastructure/k8s/

# 4. Access frontend
kubectl port-forward svc/frontend 3100:80 -n trading-hub
# http://localhost:3100
```

---

## Configuration

### Environment Variables

See `.env.example` for all 50+ configuration parameters:

```bash
# Database
DB_USER=trading_hub
DB_PASSWORD=trading_password_dev
DB_NAME=trading_hub

# Kafka
KAFKA_BROKERS=kafka:29092

# Redis
REDIS_URL=redis://redis:6379

# API
JWT_SECRET=change-in-production

# Trading Rules
MAX_ORDER_SIZE=1000000
MAX_LEVERAGE=3
RISK_LIMIT_PERCENTAGE=5
```

### Kubernetes Secrets

Update `infrastructure/k8s/secrets.yaml` with:
- Real database credentials
- JWT secret
- API keys
- TLS certificates

---

## Database Schema

### Core Tables

| Table | Purpose | Records |
|-------|---------|---------|
| users | Authentication & authorization | Per user |
| orders | Order lifecycle | Per order |
| holdings | Current positions | Per symbol per user |
| transactions | Trade history | Per trade |
| portfolio_snapshots | Historical snapshots | Daily per user |
| strategies | Strategy definitions | Per strategy |
| backtest_results | Backtest outcomes | Per backtest |
| market_data_cache | Price data cache | Real-time |
| api_activity_logs | API audit trail | Per request |
| alerts | Price/risk alerts | Per alert |

**Features:**
- 20+ performance indexes
- ENUM types for data integrity
- UUID primary keys
- Foreign key constraints
- Automatic timestamp triggers
- Compliance-ready retention (1 year for trades)
- JSONB support for flexible schemas

---

## Kafka Topics (19 Total)

### Real-Time Topics
- `market-data` - Market price updates
- `orders` - Order events
- `trades` - Trade executions
- `strategy-signals` - Trading signals
- `risk-events` - Risk limit breaches

### Batch Topics
- `portfolio-updates` - Portfolio changes
- `portfolio-snapshots` - Daily snapshots (1 year retention)
- `backtest-results` - Backtest results (1 year retention)

### System Topics
- `alerts`, `notifications`, `audit-log`, `system-events`

### Compacted Topics
- `user-state` - User state store
- `position-state` - Position state store

---

## Monitoring

### Components

- **Prometheus** (port 9090) - Metrics collection
- **Grafana** (port 3000) - Visualization and dashboards
- **AlertManager** (port 9093) - Alert routing
- **Exporters** - Redis, PostgreSQL, Node, Kafka, cAdvisor

### Key Metrics

- Request latency (p50, p95, p99)
- Error rates by service
- Order throughput (orders/sec)
- Trade execution latency
- Portfolio calculation time
- Service health and uptime

### Deployment

```bash
docker-compose -f docker-compose.yml \
               -f infrastructure/monitoring/docker-compose.monitoring.yml \
               up -d
```

---

## Event-Driven Architecture

### Event Types (60+)

**Categories:**
- Market Data (MARKET_DATA_UPDATE, PRICE_ALERT_TRIGGERED)
- Orders (ORDER_PLACED, ORDER_FILLED, ORDER_CANCELLED)
- Trades (TRADE_EXECUTED, TRADE_CONFIRMED)
- Portfolio (PORTFOLIO_UPDATED, HOLDING_SOLD)
- Strategies (STRATEGY_DEPLOYED, STRATEGY_SIGNAL)
- Risk (RISK_LIMIT_BREACH, CIRCUIT_BREAKER_TRIGGERED)
- Backtesting (BACKTEST_COMPLETED, BACKTEST_FAILED)

See `shared/events/event-types.js` for complete list.

### Consumer Groups

- API Gateway
- Trading Engine
- Order Management
- Portfolio Service
- Backtesting Engine
- Notification Service
- Analytics Service
- Compliance Service

---

## Production Deployment

### Prerequisites

- Docker 20.10+ or Kubernetes 1.20+
- 50GB+ disk space
- 4GB+ RAM
- Git for version control

### Pre-Deployment Checklist

1. Update `.env` with production values
2. Generate strong JWT secret
3. Update database credentials
4. Update API keys
5. Configure TLS certificates
6. Update Kubernetes ingress domain
7. Update secret values in `secrets.yaml`
8. Configure AlertManager notifications
9. Set up log aggregation
10. Test failover procedures

### Deployment Steps

**Docker Compose:**
```bash
./infrastructure/scripts/setup.sh
```

**Kubernetes:**
```bash
kubectl apply -f infrastructure/k8s/namespace.yaml
kubectl apply -f infrastructure/k8s/secrets.yaml
kubectl apply -f infrastructure/k8s/
```

---

## Useful Commands

### Docker

```bash
# View logs
docker-compose logs -f [service]

# Execute command
docker-compose exec [service] bash

# Check status
docker-compose ps

# Rebuild images
docker-compose build --no-cache
```

### Kubernetes

```bash
# Check pod status
kubectl get pods -n trading-hub

# View logs
kubectl logs -f deployment/api-gateway -n trading-hub

# Port forward
kubectl port-forward svc/api-gateway 3000:3000 -n trading-hub

# Scale deployment
kubectl scale deployment api-gateway --replicas=5 -n trading-hub
```

### Database

```bash
# Connect
psql -h localhost -U trading_hub -d trading_hub

# List tables
\dt

# View specific table
SELECT * FROM users LIMIT 10;
```

### Kafka

```bash
# List topics
kafka-topics --list --bootstrap-server localhost:9092

# Consume messages
kafka-console-consumer --topic market-data \
  --bootstrap-server localhost:9092 \
  --from-beginning
```

---

## Troubleshooting

### Service Won't Start
1. Check logs: `docker-compose logs [service]`
2. Verify ports: `lsof -i :[port]`
3. Check disk space: `df -h`
4. Check network: `docker network inspect trading-network`

### High Latency
1. Check CPU/memory: `docker stats`
2. View Prometheus metrics
3. Check database slow logs
4. Monitor Kafka lag

### Data Issues
1. Verify Kafka replication
2. Check idempotency
3. Review transaction logs
4. Perform reconciliation

See **INFRASTRUCTURE_GUIDE.md** for detailed troubleshooting.

---

## Next Steps

1. Review INFRASTRUCTURE_GUIDE.md
2. Update .env and secrets
3. Deploy infrastructure
4. Configure monitoring
5. Load test system
6. Set up alerts
7. Configure backups
8. Document runbooks
9. Train team
10. Launch!

---

## Support

For detailed information, see:
- **INFRASTRUCTURE_GUIDE.md** - Complete documentation
- **FILES_CREATED.txt** - File manifest and inventory
- Database schema comments in `postgres-init.sql`
- Event definitions in `shared/events/event-types.js`
- Kafka configuration in `shared/config/kafka-topics.js`

---

## Version

v1.0.0 - Finance Trading Hub Infrastructure  
Created: April 9, 2026

---

**Last Updated**: April 9, 2026
