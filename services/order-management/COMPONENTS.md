# Order Management System - Component Reference

## Complete File Listing & Descriptions

### Configuration Files
| File | Purpose | Key Variables |
|------|---------|---------------|
| `.env.example` | Environment template | PORT, NODE_ENV, DB_*, REDIS_*, KAFKA_*, TRADING, RISK |
| `package.json` | Dependencies & scripts | express, pg, redis, kafkajs, uuid, dotenv, winston, cors, helmet |
| `docker-compose.yml` | Local development stack | PostgreSQL, Redis, Kafka, Zookeeper, Kafka UI |
| `Dockerfile` | Production container image | Node 18 Alpine, multi-stage build |

---

## Source Code Structure

### Core Application (`src/`)

#### Server & App Setup
```
src/server.js
├─ Starts HTTP server
├─ Initializes all services (DB, Redis, Kafka)
├─ Starts execution schedulers
├─ Handles graceful shutdown
└─ Error handlers (SIGTERM, SIGINT, unhandledRejection)

src/app.js
├─ Express configuration
├─ Middleware (helmet, cors, logging)
├─ Route registration
└─ Error handlers
```

#### Configuration (`src/config/`)
```
src/config/index.js
├─ Loads environment variables
├─ Exports configuration objects:
│  ├─ PORT, NODE_ENV, LOG_LEVEL
│  ├─ DATABASE (host, port, credentials)
│  ├─ REDIS (host, port, db)
│  ├─ KAFKA (brokers, clientId)
│  ├─ KAFKA_TOPICS (orders, trades, fills)
│  ├─ TRADING (paperTradingMode, slippage, delays)
│  └─ RISK (maxOrderSize, maxPositionSize, maxDailyLoss)

src/config/database.js
├─ PostgreSQL Pool initialization
├─ Connection pooling (max 20, idle timeout 30s)
├─ Database schema initialization:
│  ├─ orders table (14 columns, 4 indexes)
│  ├─ fills table (10 columns, 3 indexes)
│  └─ order_audit table (7 columns, 2 indexes)
└─ Helper function: initializeDatabase()
```

#### Controllers (`src/controllers/`)
```
src/controllers/orderController.js
├─ placeOrder(req, res)              - POST /orders
├─ listOrders(req, res)              - GET /orders (with filters)
├─ getOrder(req, res)                - GET /orders/:id
├─ getActiveOrders(req, res)         - GET /orders/active
├─ cancelOrderHandler(req, res)      - DELETE /orders/:id
├─ getOrderHistory(req, res)         - GET /orders/history
├─ getOrderStats(req, res)           - GET /orders/stats
├─ executeQueueHandler(req, res)     - POST /orders/execute-queue
├─ getMarketData(req, res)           - GET /orders/market-data/:symbol
├─ testFillOrder(req, res)           - POST /orders/test/fill
└─ healthCheck(req, res)             - GET /health
```

#### Data Models (`src/models/`)
```
src/models/order.js
├─ createOrder(userData)             - Insert new order
├─ getOrderById(orderId)             - SELECT by ID
├─ getOrdersByUser(userId, filters)  - SELECT with filtering
├─ getActiveOrdersByUser(userId)     - SELECT non-terminal orders
├─ updateOrderStatus(orderId, newStatus, errorMessage)
├─ updateOrderFill(orderId, filledQty, avgPrice)
├─ cancelOrder(orderId, reason)      - Mark as CANCELLED
├─ incrementRetryCount(orderId)      - Increment retry counter
├─ getOrdersPendingRetry(maxRetries) - SELECT for retry
├─ logOrderAudit(orderId, action, oldStatus, newStatus, details)
├─ createFill(orderId, userId, symbol, side, qty, price)
└─ getFillsByOrder(orderId)          - Get all fills for order
```

#### Business Services (`src/services/`)

**Order Service** (`src/services/orderService.js`)
```
├─ validateOrder(orderData)          - Validate required fields
├─ performRiskChecks(orderData)      - Check limits & positions
├─ placeOrder(orderData)             - Main order placement flow
│  ├─ Validate
│  ├─ Risk check
│  ├─ Create in DB
│  ├─ Update status
│  ├─ Cache in Redis
│  └─ Publish to Kafka
├─ cancelOrder(orderId, userId, reason) - Cancel active order
├─ fillOrder(orderId, qty, price)    - Record order fill
│  ├─ Calculate avg price
│  ├─ Update order
│  ├─ Create fill record
│  ├─ Cache update
│  ├─ Publish to Redis
│  └─ Publish to Kafka
├─ retryFailedOrders()               - Exponential backoff retry
├─ getOrderWithFills(orderId)        - Fetch order + all fills
└─ getUserOrderStats(userId)         - Aggregate user stats
```

**Execution Service** (`src/services/executionService.js`)
```
├─ calculateSlippage(qty, price, side) - Size-based slippage model
├─ determineFillQuantity(order)      - Partial fill (30% probability)
├─ executeOrder(order)               - Paper trading execution
│  ├─ Simulate delay (1-2s)
│  ├─ Calculate fill price
│  ├─ Determine fill quantity
│  └─ Record fill
├─ processOrderQueue()               - Execute pending orders in batches
├─ simulateMarketData(symbol)        - Generate bid-ask data
├─ startExecutionScheduler(interval) - Auto-execute orders (5s default)
└─ startRetryScheduler(interval)     - Auto-retry failed (60s default)
```

#### Routes (`src/routes/`)
```
src/routes/orders.js
├─ POST /                            → placeOrder
├─ GET /                             → listOrders
├─ GET /active                       → getActiveOrders
├─ GET /history                      → getOrderHistory
├─ GET /stats                        → getOrderStats
├─ POST /execute-queue               → executeQueueHandler
├─ GET /market-data/:symbol          → getMarketData
├─ GET /:id                          → getOrder
├─ DELETE /:id                       → cancelOrderHandler
└─ POST /test/fill                   → testFillOrder
```

#### Utilities (`src/utils/`)

**Logger** (`src/utils/logger.js`)
```
├─ Configuration: Winston logger
├─ Format: timestamp, level, message, metadata (JSON)
├─ Transports:
│  ├─ Console (colored, dev-friendly)
│  ├─ File: logs/error.log (production)
│  └─ File: logs/combined.log (production)
├─ Rotation: 5MB per file, 10 files max
└─ Export: default logger instance
```

**Redis** (`src/utils/redis.js`)
```
├─ initializeRedis()                 - Connect to Redis
├─ getRedisClient()                  - Get singleton client
├─ cacheOrderState(orderId, data, ttl) - Cache order (1h default)
├─ getCachedOrderState(orderId)      - Retrieve cached order
├─ deleteCachedOrderState(orderId)   - Evict from cache
├─ cacheUserActiveOrders(userId, ids, ttl) - Cache active list
├─ getCachedUserActiveOrders(userId) - Retrieve active list
├─ incrementOrderFillCounter(key, ttl) - Rate limit counter
├─ publishOrderEvent(channel, event) - Pub/Sub event
├─ subscribeToOrderEvents(channel, callback) - Subscribe
└─ disconnectRedis()                 - Cleanup
```

**Kafka** (`src/utils/kafka.js`)
```
├─ initializeProducer()              - Create producer (idempotent)
├─ initializeConsumer(groupId, topics, handler) - Create consumer
├─ sendMessage(topic, messages)      - Publish messages
│  ├─ Format: key, value (JSON), timestamp, headers
│  ├─ Compression: Gzip
│  ├─ Acks: All replicas must acknowledge
│  └─ Retries: 3 attempts
├─ disconnectProducer()              - Cleanup producer
├─ disconnectConsumer()              - Cleanup consumer
└─ kafka instance (Kafka client)
```

---

## Test Suites

### Unit & Integration Tests (`tests/`)

**Order Model Tests** (`tests/orderModel.test.js`)
```
├─ Order Model - Basic CRUD operations
├─ Order Service - Business Logic
│  ├─ Order validation (userId, symbol, side, type, qty, price)
│  └─ Status constraints
├─ Execution Service - Paper Trading
├─ Logger Configuration
├─ Config Module (all sections)
├─ Express App Setup
├─ Order Routes
└─ Controller Functions
```

**Integration Tests** (`tests/integration.test.js`)
```
├─ Order Placement Flow (BUY, SELL, MARKET, LIMIT)
├─ Order Cancellation Flow (cancellable states)
├─ Order Fill Flow (full, partial, avg price)
├─ Risk Management (order size, position size)
├─ Kafka Integration (messaging)
├─ Redis Integration (cache)
├─ API Controllers (response handling)
├─ Execution Service Schedulers
├─ Database Schema
└─ Order Statuses
```

---

## Documentation

| File | Content | Audience |
|------|---------|----------|
| `README.md` | Project overview, features, quick start | Everyone |
| `QUICKSTART.md` | 5-minute setup, common tasks, debugging | New users |
| `API.md` | Complete endpoint reference, examples | API consumers |
| `ARCHITECTURE.md` | System design, data flows, scalability | Architects, developers |
| `SETUP.md` | Production deployment, monitoring, scaling | DevOps, operations |
| `COMPONENTS.md` | This file - component reference | Developers |

---

## Data Models

### Order Record
```javascript
{
  id: UUID,                    // Primary key
  user_id: string,             // User identifier
  symbol: string,              // Trading symbol (AAPL, BTC, etc)
  side: string,                // BUY or SELL
  type: string,                // MARKET, LIMIT, or STOP_LOSS
  quantity: decimal,           // Order quantity
  price: decimal,              // Limit/stop price
  filled_quantity: decimal,    // Amount filled so far
  avg_fill_price: decimal,     // Average fill price
  status: string,              // PENDING, SUBMITTED, PARTIALLY_FILLED, FILLED, CANCELLED, REJECTED, EXPIRED
  strategy_id: string,         // Strategy identifier (optional)
  error_message: string,       // Error details if failed
  retry_count: integer,        // Number of retries attempted
  created_at: timestamp,       // Order creation time
  updated_at: timestamp        // Last update time
}
```

### Fill Record
```javascript
{
  id: UUID,                    // Primary key
  order_id: UUID,              // Foreign key to order
  user_id: string,             // User identifier
  symbol: string,              // Trading symbol
  side: string,                // BUY or SELL
  quantity: decimal,           // Fill quantity
  price: decimal,              // Fill price
  total_value: decimal,        // quantity * price
  execution_timestamp: timestamp, // When fill occurred
  created_at: timestamp        // Record creation time
}
```

### Audit Record
```javascript
{
  id: UUID,                    // Primary key
  order_id: UUID,              // Foreign key to order
  action: string,              // STATUS_CHANGE, FILL, CANCEL
  old_status: string,          // Previous status
  new_status: string,          // New status
  details: json,               // Additional data (error, amount, etc)
  created_at: timestamp        // When action occurred
}
```

---

## Configuration Objects

### DATABASE Config
```javascript
{
  host: string,               // PostgreSQL host
  port: number,               // PostgreSQL port
  database: string,           // Database name
  user: string,               // Database user
  password: string,           // Database password
  max: number,                // Max connections (20)
  idleTimeoutMillis: number,  // Idle timeout (30s)
  connectionTimeoutMillis: number // Connection timeout (2s)
}
```

### REDIS Config
```javascript
{
  host: string,               // Redis host
  port: number,               // Redis port
  password: string,           // Redis auth password
  db: number,                 // Database number (0)
  retryStrategy: function     // Retry backoff (max 2s)
}
```

### KAFKA Config
```javascript
{
  brokers: string[],          // Broker addresses
  clientId: string,           // Client identifier
  connectionTimeout: number,  // Connection timeout (10s)
  requestTimeout: number      // Request timeout (30s)
}
```

### TRADING Config
```javascript
{
  paperTradingMode: boolean,  // Enable paper trading simulation
  maxSlippage: number,        // Max slippage % (0.05)
  fillDelayMs: number,        // Fill delay in ms (1000)
  partialFillProbability: number, // Partial fill chance (0.3)
  maxRetryAttempts: number,   // Max retry attempts (3)
  retryBackoffBaseMs: number  // Backoff base in ms (1000)
}
```

### RISK Config
```javascript
{
  maxOrderSize: number,       // Max order value ($1M)
  maxPositionSize: number,    // Max position per symbol ($5M)
  maxDailyLoss: number        // Max daily loss ($100k)
}
```

---

## Kafka Topics

| Topic | Purpose | Messages | Consumers |
|-------|---------|----------|-----------|
| `orders` | Order events | Place, cancel, retry | Execution service |
| `trades` | Trade execution | Fills | Settlement, reporting |
| `fills` | Fill details | Fill records | Analytics, risk |

---

## Database Indexes

### Orders Table
```sql
PRIMARY KEY (id)
INDEX idx_orders_user_id ON (user_id)
INDEX idx_orders_symbol ON (symbol)
INDEX idx_orders_status ON (status)
INDEX idx_orders_strategy_id ON (strategy_id)
INDEX idx_orders_created_at ON (created_at)
INDEX idx_orders_user_status ON (user_id, status)
```

### Fills Table
```sql
PRIMARY KEY (id)
FOREIGN KEY (order_id) REFERENCES orders(id)
INDEX idx_fills_order_id ON (order_id)
INDEX idx_fills_user_id ON (user_id)
INDEX idx_fills_created_at ON (created_at)
```

### Order Audit Table
```sql
PRIMARY KEY (id)
FOREIGN KEY (order_id) REFERENCES orders(id)
INDEX idx_audit_order_id ON (order_id)
INDEX idx_audit_created_at ON (created_at)
```

---

## API Endpoints Summary

### Order Management
- `POST /orders` - Place new order
- `GET /orders` - List orders (paginated, filterable)
- `GET /orders/:id` - Get order with fills
- `DELETE /orders/:id` - Cancel order

### Order Queries
- `GET /orders/active` - Active orders (not filled/cancelled)
- `GET /orders/history` - Historical orders (paginated)
- `GET /orders/stats` - User statistics

### Market Data
- `GET /orders/market-data/:symbol` - Simulated market data

### Execution
- `POST /orders/execute-queue` - Manual queue processing

### Testing
- `POST /orders/test/fill` - Test fill endpoint

### System
- `GET /health` - Health check

---

## Error Handling

### Validation Errors (400)
- Missing required fields
- Invalid side (not BUY/SELL)
- Invalid type (not MARKET/LIMIT/STOP_LOSS)
- Negative quantity
- Missing price for LIMIT/STOP_LOSS

### Business Logic Errors (400)
- Order size exceeds limit
- Position size exceeds limit
- Cannot cancel in current status
- User not authorized

### Not Found (404)
- Order not found
- User has no orders

### Server Errors (500)
- Database connection failure
- Redis connection failure
- Kafka connection failure
- Unhandled exceptions

---

## Performance Metrics

| Metric | Target | Achievable |
|--------|--------|-----------|
| Order placement latency | <100ms | Yes |
| Order retrieval (cached) | <50ms | Yes |
| Order list (filtered) | <200ms | Yes |
| Fill execution | 1-2s | Yes (paper trading) |
| Concurrent users | 100+ | Yes |
| Throughput (orders/sec) | 100+ | Yes |

---

## Security Features

- User ownership verification
- Environment variable secrets
- Input validation & sanitization
- SQL injection prevention (parameterized queries)
- Error message sanitization
- Audit trail logging
- Graceful error handling
- Connection pooling (no connection leaks)

---

## Deployment Targets

- **Local Development**: `npm run dev`
- **Docker Container**: `docker run` or `docker-compose up`
- **Production Linux**: PM2 or systemd service
- **Kubernetes**: Helm chart (not included)
- **Serverless**: Lambda/Cloud Functions (requires adaptation)

---

This comprehensive component reference covers every file, function, and configuration in the Order Management System. Use this as a guide for development, debugging, and maintenance.
