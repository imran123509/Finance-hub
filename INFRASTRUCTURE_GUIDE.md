# Finance Trading Hub - Infrastructure & Deployment Guide

## Overview

This document provides a comprehensive guide to the hedge-fund-grade Finance Trading Hub infrastructure and deployment configuration.

## Project Structure

```
finance-trading-hub/
├── docker-compose.yml                 # Production Docker Compose configuration
├── docker-compose.dev.yml             # Development overrides (hot-reload, debug ports)
├── .env.example                       # Environment variable template
│
├── infrastructure/
│   ├── docker/
│   │   └── postgres-init.sql          # Database initialization script
│   │
│   ├── k8s/                           # Kubernetes manifests
│   │   ├── namespace.yaml             # trading-hub namespace
│   │   ├── configmap.yaml             # ConfigMaps for all services
│   │   ├── secrets.yaml               # Secrets template (update with real values)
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
│   │   └── ingress.yaml               # Nginx Ingress configuration
│   │
│   ├── monitoring/
│   │   ├── prometheus.yml             # Prometheus scrape configuration
│   │   └── docker-compose.monitoring.yml  # Monitoring stack (Prometheus, Grafana)
│   │
│   └── scripts/
│       ├── setup.sh                   # Complete infrastructure setup script
│       └── teardown.sh                # Complete teardown script
│
├── shared/
│   ├── events/
│   │   └── event-types.js             # Shared event type definitions
│   └── config/
│       └── kafka-topics.js            # Kafka topic configurations
│
└── services/                          # Microservices
    ├── api-gateway/
    ├── market-data-service/
    ├── trading-engine/
    ├── order-management/
    ├── portfolio-service/
    └── backtesting-engine/
```

## Quick Start

### Prerequisites

- Docker 20.10+
- Docker Compose 2.0+ or `docker compose` plugin
- 50GB+ free disk space
- 4GB+ available RAM
- Git

### Setup Instructions

1. **Clone and navigate to project:**
   ```bash
   cd finance-trading-hub
   ```

2. **Run setup script:**
   ```bash
   chmod +x infrastructure/scripts/setup.sh
   ./infrastructure/scripts/setup.sh
   ```

   The script will:
   - Check prerequisites (Docker, docker-compose)
   - Copy `.env.example` to `.env`
   - Build all Docker images
   - Start infrastructure (Zookeeper, Kafka, Redis, PostgreSQL)
   - Wait for health checks
   - Start application services
   - Display access URLs

3. **Access the application:**
   - Frontend: http://localhost:3100
   - API Gateway: http://localhost:3000
   - Prometheus: http://localhost:9090 (if monitoring stack running)
   - Grafana: http://localhost:3000 (if monitoring stack running)

### Development Mode

Start services with hot-reload and debug ports:

```bash
./infrastructure/scripts/setup.sh dev
```

Or manually:

```bash
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

Debug ports available:
- API Gateway: 9229
- Market Data: 9230
- Trading Engine: 9231
- Order Management: 9232
- Portfolio Service: 9233
- Backtesting Engine: 9234

Connect your IDE debugger to `localhost:9229` (or respective service port).

## Docker Compose Architecture

### Services

**Infrastructure Services:**
- **zookeeper** (port 2181): Kafka coordination
- **kafka** (port 9092): Message broker with auto-topic creation
- **redis** (port 6379): In-memory cache and session store
- **postgres** (port 5432): Relational database

**Application Services:**
- **api-gateway** (port 3000): Central API, authentication, routing
- **market-data-service** (port 8001): Market data aggregation and caching
- **trading-engine** (port 8002): Trade execution, risk management
- **order-management** (port 3001): Order lifecycle management
- **portfolio-service** (port 3002): Portfolio tracking and analytics
- **backtesting-engine** (port 8003): Strategy backtesting
- **frontend** (port 3100): React web application

### Health Checks

All services include:
- Liveness probes: Restart unhealthy containers
- Readiness probes: Route traffic only to ready containers
- Configurable timeouts and thresholds

### Auto-Created Kafka Topics

- `market-data` (6 partitions)
- `orders` (6 partitions)
- `trades` (6 partitions)
- `portfolio-updates` (6 partitions)
- `alerts` (4 partitions)
- Plus other specialized topics

## Kubernetes Deployment

### Prerequisites

- Kubernetes cluster 1.20+
- kubectl configured
- Helm 3.0+ (optional)
- StorageClass configured for PersistentVolumes

### Deployment Steps

1. **Create namespace:**
   ```bash
   kubectl apply -f infrastructure/k8s/namespace.yaml
   ```

2. **Create secrets (update with real values):**
   ```bash
   # Edit secrets.yaml with actual credentials
   kubectl apply -f infrastructure/k8s/secrets.yaml
   ```

3. **Create ConfigMaps:**
   ```bash
   kubectl apply -f infrastructure/k8s/configmap.yaml
   ```

4. **Deploy infrastructure:**
   ```bash
   kubectl apply -f infrastructure/k8s/kafka-statefulset.yaml
   kubectl apply -f infrastructure/k8s/redis-deployment.yaml
   kubectl apply -f infrastructure/k8s/postgres-statefulset.yaml
   ```

5. **Wait for infrastructure readiness:**
   ```bash
   kubectl wait --for=condition=ready pod -l app=kafka -n trading-hub --timeout=300s
   kubectl wait --for=condition=ready pod -l app=redis -n trading-hub --timeout=300s
   kubectl wait --for=condition=ready pod -l app=postgres -n trading-hub --timeout=300s
   ```

6. **Deploy application services:**
   ```bash
   kubectl apply -f infrastructure/k8s/api-gateway-deployment.yaml
   kubectl apply -f infrastructure/k8s/market-data-deployment.yaml
   kubectl apply -f infrastructure/k8s/trading-engine-deployment.yaml
   kubectl apply -f infrastructure/k8s/order-management-deployment.yaml
   kubectl apply -f infrastructure/k8s/portfolio-deployment.yaml
   kubectl apply -f infrastructure/k8s/backtesting-deployment.yaml
   kubectl apply -f infrastructure/k8s/frontend-deployment.yaml
   ```

7. **Deploy Ingress:**
   ```bash
   kubectl apply -f infrastructure/k8s/ingress.yaml
   ```

### Kubernetes Features

**StatefulSets:**
- Zookeeper (1 replica)
- Kafka (1 replica, 50Gi storage)
- PostgreSQL (1 replica, 100Gi storage)

**Deployments with Auto-Scaling:**
- API Gateway: 3-10 replicas (70% CPU target)
- Market Data: 2-5 replicas (75% CPU target)
- Trading Engine: 2-8 replicas (70% memory target)
- Order Management: 2-8 replicas
- Portfolio Service: 2-5 replicas
- Backtesting Engine: 1-4 replicas
- Frontend: 3-10 replicas

**Resource Limits:**
- CPU requests/limits defined for all services
- Memory requests/limits defined for all services
- PodDisruptionBudgets ensure high availability

**Networking:**
- ClusterIP services for internal communication
- LoadBalancer service for Ingress
- NetworkPolicy for traffic control
- TLS support via cert-manager

## Database Schema

### Core Tables

**users:**
- User accounts with authentication
- API keys and roles
- 2FA support

**orders:**
- Order lifecycle tracking
- Market, limit, stop, stop-limit orders
- Status: pending, open, partially_filled, filled, cancelled, rejected

**holdings:**
- Current position tracking
- Cost basis and market value
- Gain/loss calculation

**transactions:**
- Trade history
- Commission tracking
- Full audit trail

**portfolio_snapshots:**
- Daily/periodic snapshots
- Performance metrics
- Historical analysis

**strategies:**
- Strategy definitions
- Parameters (JSONB)
- Status tracking

**backtest_results:**
- Backtest execution results
- Performance metrics
- Risk analysis

**market_data_cache:**
- OHLCV data caching
- Multiple timeframes
- TTL-based cleanup

### Indexes

All tables include:
- Primary key indexes
- Foreign key indexes
- Query performance indexes
- Composite indexes for common queries

## Monitoring & Observability

### Monitoring Stack

Deploy monitoring with:

```bash
docker-compose -f docker-compose.yml -f infrastructure/monitoring/docker-compose.monitoring.yml up -d
```

**Components:**
- **Prometheus** (9090): Metrics collection
- **Grafana** (3000): Visualization and dashboards
- **AlertManager** (9093): Alert routing and notification
- **Node Exporter**: Host metrics
- **Redis Exporter**: Redis metrics
- **PostgreSQL Exporter**: Database metrics
- **Kafka Exporter**: Kafka metrics

### Key Metrics

**Application Metrics:**
- Request latency (p50, p95, p99)
- Error rates by endpoint
- Order throughput (orders/sec)
- Trade execution latency
- Portfolio calculation time

**Infrastructure Metrics:**
- CPU and memory usage
- Disk I/O and space
- Network bandwidth
- Database connection pool
- Kafka lag and throughput

### Alerts

Configure alerts in `prometheus.yml`:
- High latency (>1s)
- Error rate >1%
- Service down
- Low disk space
- Database connection issues
- Kafka lag >1000 messages

## Environment Configuration

### Key Variables

```env
# Database
DB_USER=trading_hub
DB_PASSWORD=trading_password_dev
DB_NAME=trading_hub

# Kafka
KAFKA_BROKERS=kafka:29092

# Redis
REDIS_URL=redis://redis:6379

# API
JWT_SECRET=your-secret-key-change-in-production

# Market Data
MARKET_DATA_PROVIDER=alpha-vantage
MARKET_DATA_API_KEY=demo

# Risk Management
MAX_ORDER_SIZE=1000000
MAX_LEVERAGE=3
RISK_LIMIT_PERCENTAGE=5

# Feature Flags
FEATURE_PAPER_TRADING=true
FEATURE_LIVE_TRADING=false
```

## Event-Driven Architecture

### Kafka Topics

**Real-Time Topics:**
- `market-data`: Market updates (6 partitions)
- `orders`: Order events (6 partitions)
- `trades`: Trade executions (6 partitions)
- `strategy-signals`: Trading signals (6 partitions)

**Batch Topics:**
- `portfolio-updates`: Portfolio changes (6 partitions)
- `portfolio-snapshots`: Daily snapshots (3 partitions, 1 year retention)
- `backtest-results`: Backtest outcomes (1 year retention)

**Compacted Topics:**
- `user-state`: User state store
- `position-state`: Position state store

### Event Types

See `shared/events/event-types.js` for:
- All event type constants
- Event severity and priority levels
- Order, trade, portfolio, strategy events
- Base event class for serialization

## Useful Commands

### Docker Compose

```bash
# Start all services
docker-compose up -d

# Start with development overrides
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d

# View logs
docker-compose logs -f [service]

# Stop services
docker-compose stop

# Remove containers and volumes
docker-compose down -v

# Execute command in container
docker-compose exec [service] [command]
```

### Kubernetes

```bash
# Deploy all manifests
kubectl apply -f infrastructure/k8s/

# Check status
kubectl get pods -n trading-hub
kubectl get svc -n trading-hub
kubectl get ingress -n trading-hub

# View logs
kubectl logs -f deployment/api-gateway -n trading-hub

# Port forward for local access
kubectl port-forward svc/api-gateway 3000:3000 -n trading-hub

# Scale deployment
kubectl scale deployment api-gateway --replicas=5 -n trading-hub

# Delete all resources
kubectl delete namespace trading-hub
```

### Database

```bash
# Connect to PostgreSQL
psql -h localhost -U trading_hub -d trading_hub

# List tables
\dt

# View user data
SELECT * FROM users;

# Check order status
SELECT id, symbol, status, filled_quantity FROM orders;
```

### Kafka

```bash
# List topics
docker exec kafka kafka-topics --bootstrap-server localhost:9092 --list

# Create topic
docker exec kafka kafka-topics --create --topic my-topic --bootstrap-server localhost:9092

# Describe topic
docker exec kafka kafka-topics --describe --topic market-data --bootstrap-server localhost:9092

# Consume messages
docker exec kafka kafka-console-consumer --topic market-data --bootstrap-server localhost:9092 --from-beginning

# Monitor consumer lag
docker exec kafka kafka-consumer-groups --list --bootstrap-server localhost:9092
```

### Redis

```bash
# Connect to Redis
redis-cli -h localhost

# Monitor commands
MONITOR

# Check memory usage
INFO memory

# List keys
KEYS *

# Flush all data
FLUSHALL
```

## Cleanup

### Full Teardown

```bash
./infrastructure/scripts/teardown.sh
```

The script will:
- Stop all running containers
- Remove containers and networks
- Optionally remove volumes (deletes data)
- Optionally remove images

### Partial Cleanup

```bash
# Stop services without removing
docker-compose stop

# Stop specific service
docker-compose stop api-gateway

# Remove only containers
docker-compose rm

# Remove volumes
docker-compose down -v
```

## Production Considerations

### Security

1. **Update secrets.yaml with real values:**
   - Generate strong JWT secret
   - Use vault or sealed-secrets for sensitive data
   - Rotate API keys regularly

2. **Network security:**
   - Deploy behind WAF (Web Application Firewall)
   - Use HTTPS/TLS everywhere
   - Implement DDoS protection
   - Restrict access by IP

3. **Database security:**
   - Enable SSL connections
   - Use strong passwords
   - Enable audit logging
   - Regular backups

### Scaling

1. **Horizontal Scaling:**
   - Increase replica count for stateless services
   - Use HPA for automatic scaling
   - Database read replicas for reporting

2. **Vertical Scaling:**
   - Increase resource limits
   - Use dedicated node pools
   - Optimize database queries

### Monitoring & Alerting

1. **Set up monitoring:**
   - Deploy Prometheus and Grafana
   - Configure custom dashboards
   - Set up alert thresholds

2. **Log aggregation:**
   - Use ELK stack or Cloud Logging
   - Centralize all logs
   - Set retention policies

3. **APM (Application Performance Monitoring):**
   - Integrate Datadog, New Relic, or equivalent
   - Trace distributed transactions
   - Monitor performance trends

### Backup & Recovery

1. **Database backups:**
   ```bash
   docker exec postgres pg_dump -U trading_hub trading_hub > backup.sql
   ```

2. **Volume backups:**
   - Regular snapshots of PersistentVolumes
   - Test recovery procedures
   - Document RTO/RPO requirements

## Troubleshooting

### Service won't start

1. Check logs: `docker-compose logs [service]`
2. Verify ports not in use: `lsof -i :[port]`
3. Check disk space: `df -h`
4. Verify network connectivity: `docker network ls`

### Database connection issues

1. Verify PostgreSQL running: `docker ps | grep postgres`
2. Check credentials in .env
3. Test connection: `psql -h localhost -U trading_hub`
4. Check network: `docker network inspect trading-network`

### High latency/performance issues

1. Check service logs for errors
2. Monitor resource usage: `docker stats`
3. Check Prometheus metrics
4. Review slow query logs in PostgreSQL
5. Check Kafka lag in consumer groups

### Data inconsistency

1. Check Kafka topic replication
2. Verify idempotency in event handlers
3. Review transaction logs
4. Perform data reconciliation

## Support & Documentation

- **API Documentation**: Available at `/api/docs` (Swagger/OpenAPI)
- **Kafka Topics**: See `shared/config/kafka-topics.js`
- **Event Types**: See `shared/events/event-types.js`
- **Database Schema**: See `infrastructure/docker/postgres-init.sql`

## License

Proprietary - Finance Trading Hub Infrastructure

## Version

v1.0.0 - 2026-04-09
