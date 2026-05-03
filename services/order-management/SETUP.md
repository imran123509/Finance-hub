# Order Management System - Setup & Deployment Guide

## Prerequisites

- Node.js 18.0.0 or higher
- PostgreSQL 12+
- Redis 6+
- Apache Kafka 2.8+ or compatible
- Docker (optional, for containerized deployment)

## Local Development Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy the example environment file and update values:
```bash
cp .env.example .env
```

Edit `.env` with your local configuration:
```
PORT=3001
NODE_ENV=development
LOG_LEVEL=debug

DB_HOST=localhost
DB_PORT=5432
DB_NAME=order_management
DB_USER=postgres
DB_PASSWORD=postgres

REDIS_HOST=localhost
REDIS_PORT=6379

KAFKA_BROKERS=localhost:9092
PAPER_TRADING_MODE=true
```

### 3. Setup PostgreSQL

Create database:
```bash
createdb order_management
```

The schema will be automatically initialized on first server start.

### 4. Setup Redis

Start Redis server (if not running):
```bash
redis-server
```

Or using Docker:
```bash
docker run -d -p 6379:6379 redis:latest
```

### 5. Setup Kafka

Using Docker Compose (recommended):
```bash
docker-compose up -d zookeeper kafka
```

Or standalone:
```bash
# Start Zookeeper
bin/zookeeper-server-start.sh config/zookeeper.properties

# Start Kafka broker
bin/kafka-server-start.sh config/server.properties
```

### 6. Start Development Server
```bash
npm run dev
```

Server will start on http://localhost:3001

---

## Docker Deployment

### Build Docker Image
```bash
npm run docker:build
```

### Run with Docker Compose

Create `docker-compose.yml`:
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: order_management
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  zookeeper:
    image: confluentinc/cp-zookeeper:latest
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
    ports:
      - "2181:2181"

  kafka:
    image: confluentinc/cp-kafka:latest
    depends_on:
      - zookeeper
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
    ports:
      - "9092:9092"

  order-management:
    build: .
    environment:
      NODE_ENV: production
      PORT: 3001
      DB_HOST: postgres
      DB_PORT: 5432
      REDIS_HOST: redis
      KAFKA_BROKERS: kafka:9092
    ports:
      - "3001:3001"
    depends_on:
      - postgres
      - redis
      - kafka

volumes:
  postgres_data:
```

Start all services:
```bash
docker-compose up -d
```

---

## Production Deployment

### Environment Configuration
Set production environment variables:
```bash
export NODE_ENV=production
export PORT=3001
export LOG_LEVEL=info
export DB_HOST=prod-postgres.example.com
export DB_PORT=5432
export DB_NAME=order_management_prod
export DB_USER=oms_user
export DB_PASSWORD=secure_password
export REDIS_HOST=prod-redis.example.com
export KAFKA_BROKERS=kafka1:9092,kafka2:9092,kafka3:9092
export PAPER_TRADING_MODE=false
export MAX_RETRY_ATTEMPTS=5
```

### Database Backups
Set up automated backups:
```bash
# PostgreSQL backup
pg_dump order_management > backup.sql

# Automated daily backup (cron)
0 2 * * * pg_dump order_management > /backups/oms_$(date +\%Y\%m\%d).sql
```

### Monitoring & Logging

The OMS uses Winston logger with:
- Console output for development
- File output for production (`logs/` directory)
- Automatic log rotation
- Error and combined logs

Monitor logs:
```bash
tail -f logs/error.log
tail -f logs/combined.log
```

### Health Checks

The service exposes a health check endpoint:
```bash
curl http://localhost:3001/health
```

Configure your container orchestration to use this for health monitoring.

### Resource Limits

Recommended resource allocation:
```
CPU: 2-4 cores
Memory: 2-4 GB
Disk: 50+ GB (for logs and database)
Network: 1 Gbps recommended
```

---

## Testing

### Run All Tests
```bash
npm test
```

### Run Specific Test Suite
```bash
node --test tests/orderModel.test.js
node --test tests/integration.test.js
```

---

## Scaling Considerations

### Horizontal Scaling
1. Deploy multiple OMS instances behind a load balancer
2. Use shared PostgreSQL database (replicate for read-heavy workloads)
3. Use shared Redis for distributed caching
4. Use Kafka consumer groups for distributed order processing

### Vertical Scaling
- Increase Node.js worker threads
- Optimize database connection pooling
- Configure Kafka partitions to match CPU count

### Database Optimization
```sql
-- Add additional indexes for common queries
CREATE INDEX idx_orders_user_created ON orders(user_id, created_at);
CREATE INDEX idx_fills_symbol ON fills(symbol);

-- Archive old orders to separate table
CREATE TABLE orders_archive AS 
SELECT * FROM orders WHERE created_at < NOW() - INTERVAL '1 year';
```

---

## Troubleshooting

### Connection Issues
```bash
# Test PostgreSQL
psql -h localhost -U postgres -d order_management

# Test Redis
redis-cli ping

# Test Kafka
kafka-console-producer --broker-list localhost:9092 --topic orders
```

### High Memory Usage
- Increase Node.js heap size: `NODE_OPTIONS="--max-old-space-size=4096"`
- Monitor Redis memory: `redis-cli info memory`
- Check for memory leaks in long-running processes

### Database Lock Issues
```sql
-- Check active queries
SELECT * FROM pg_stat_activity;

-- Kill long-running query
SELECT pg_terminate_backend(pid) FROM pg_stat_activity 
WHERE duration > interval '1 hour';
```

### Kafka Consumer Lag
```bash
# Check consumer group status
kafka-consumer-groups --bootstrap-server localhost:9092 \
  --group order-management-consumer --describe
```

---

## Performance Tuning

### PostgreSQL
```sql
-- Optimize connection pooling
ALTER SYSTEM SET max_connections = 200;
ALTER SYSTEM SET shared_buffers = '4GB';
ALTER SYSTEM SET effective_cache_size = '12GB';
```

### Redis
```
maxmemory 2gb
maxmemory-policy allkeys-lru
```

### Kafka
- Increase partition count for parallel processing
- Configure retention policies based on requirements
- Monitor throughput: `kafka-metrics-reporter`

---

## Security Best Practices

1. **Environment Variables**: Store secrets in environment, never in code
2. **Database**: Use strong passwords, restrict network access
3. **Redis**: Disable public access, use auth
4. **Kafka**: Configure SSL/TLS if possible
5. **API**: Implement rate limiting (not included - use API gateway)
6. **Logging**: Don't log sensitive data (passwords, API keys)
7. **Updates**: Keep dependencies up to date: `npm audit`

---

## Maintenance

### Database Maintenance
```bash
# Daily
VACUUM ANALYZE orders;
VACUUM ANALYZE fills;

# Weekly
REINDEX DATABASE order_management;

# Monthly
CLUSTER orders USING idx_orders_user_status;
```

### Log Rotation
Configured in Winston logger. Logs automatically rotate at 5MB, keeping 10 files.

### Dependency Updates
```bash
# Check for updates
npm outdated

# Update dependencies
npm update

# Security audit
npm audit fix
```

---

## Disaster Recovery

### RTO: Recovery Time Objective
- Database: 30-60 minutes (from backups)
- Application: 5 minutes (restart/redeploy)
- Kafka: 5 minutes (consumer group rebalance)

### Backup Strategy
1. Daily PostgreSQL backups (retained 30 days)
2. Kafka topic retention (configurable, default 7 days)
3. Redis persistence (AOF enabled)

### Recovery Procedures
```bash
# Restore from backup
psql order_management < backup.sql

# Reset Kafka consumer group
kafka-consumer-groups --bootstrap-server localhost:9092 \
  --group order-management-consumer --reset-offsets \
  --to-earliest --execute --all-topics
```
