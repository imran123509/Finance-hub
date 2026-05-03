# API Gateway - Complete File Index

A production-grade Node.js API Gateway for hedge-fund-grade Finance Trading Hub.

## File Structure Overview

### Root Level Configuration (6 files)
- **package.json** - Node.js dependencies and scripts
- **Dockerfile** - Multi-stage Docker build for production
- **docker-compose.yml** - Local development environment setup
- **.env.example** - Environment variables template
- **.gitignore** - Git ignore patterns
- **INDEX.md** - This file

### Documentation (4 files)
- **README.md** - Comprehensive project documentation
- **API.md** - Complete API reference with examples
- **DEVELOPMENT.md** - Development guide and workflows
- **QUICKSTART.md** - 5-minute quick start guide

### Source Code Structure

#### Core Application Files (9 files)

**src/server.js**
- Server entry point
- Initializes HTTP and WebSocket servers
- Handles graceful shutdown
- Manages external service connections (Redis, Kafka, Database)
- Signal handling for SIGTERM and SIGINT

**src/app.js**
- Express application setup
- Middleware configuration (CORS, Helmet, body-parser)
- Route mounting
- Health check endpoints (/health, /ready, /version)
- 404 and error handler setup

**src/config/index.js**
- Environment configuration loader
- Configuration for all services
- Supports 40+ environment variables
- Default values for development
- Service URL configuration

**src/config/database.js**
- PostgreSQL connection pool setup
- Query execution with logging
- Health check function
- Graceful pool closure
- Slow query detection

**src/controllers/authController.js**
- User registration with password hashing
- Login with JWT token generation
- Refresh token management with Redis
- Logout with token invalidation
- Error handling for auth failures

**src/controllers/proxyController.js**
- Proxy requests to 5 downstream services
- 14 endpoint proxy functions:
  - Market data (3)
  - Trading (2)
  - Orders (4)
  - Portfolio (3)
  - Backtesting (4)
- Error handling and correlation ID passing

**src/routes/auth.js**
- Authentication route definitions
- Rate limiting on auth endpoints
- Request validation middleware
- 4 routes: register, login, refresh-token, logout

**src/routes/api.js**
- Protected API routes (all require auth)
- Rate limiting (100 general, 20 trading)
- Request validation per endpoint
- Routes for market, trading, orders, portfolio, backtesting

#### Middleware (4 files)

**src/middleware/auth.js**
- JWT authentication middleware
- Optional authentication variant
- Token verification and extraction
- User context attachment to request
- Error handling for expired/invalid tokens

**src/middleware/rateLimiter.js**
- General rate limiter (100 req/min)
- Trading rate limiter (20 req/min)
- Auth rate limiter (5 attempts/15 min)
- Redis-backed persistence
- User ID or IP-based limiting

**src/middleware/errorHandler.js**
- Global error handler middleware
- Custom ApiError class
- Async handler wrapper for automatic error catching
- Structured error logging
- Correlation ID inclusion in errors

**src/middleware/validator.js**
- Request validation functions
- Validators for:
  - Login requests
  - Registration requests
  - Refresh token requests
  - Market data queries
  - Order creation
  - Backtest requests
- Detailed error messages

#### Utilities (3 files)

**src/utils/logger.js**
- Winston structured JSON logging
- Log levels: error, warn, info, http, debug
- Color output for console in development
- File output in production
- Timestamp and context inclusion

**src/utils/redis.js**
- Redis client initialization with connection pooling
- Pub/Sub client for real-time updates
- Methods: redisGet, redisSet, redisDelete, redisPubSub
- Subscription with callback support
- Health check function
- Graceful connection closure

**src/utils/kafka.js**
- Kafka client initialization
- Producer setup with idempotency
- Consumer group setup
- Message production and subscription
- Error handling and logging
- Graceful disconnection

#### WebSocket (1 file)

**src/websocket/wsServer.js**
- WebSocket server with JWT authentication
- Connection lifecycle management
- Redis pub/sub integration
- Channel subscription management:
  - market-data
  - trades
  - portfolio-updates
  - alerts
  - order-updates
- Heartbeat/ping-pong monitoring
- Connection limit enforcement (10,000)
- Automatic cleanup on disconnect
- Graceful server shutdown

#### Tests (3 files)

**tests/auth.test.js**
- Test structure for authentication
- Register endpoint tests
- Login endpoint tests
- Token refresh tests
- Logout tests
- Error case coverage

**tests/middleware.test.js**
- Authentication middleware tests
- Rate limiter tests
- Validator middleware tests
- Error handler tests
- Security tests

**tests/websocket.test.js**
- WebSocket authentication tests
- Subscription and unsubscription tests
- Message broadcasting tests
- Heartbeat functionality tests
- Connection limit tests
- Error handling tests

## Quick Navigation

### Getting Started
1. Read **QUICKSTART.md** for 5-minute setup
2. Review **README.md** for comprehensive overview
3. Check **.env.example** for configuration

### API Reference
- **API.md** - Complete endpoint reference with examples
- **src/routes/** - All route definitions
- **src/controllers/** - Endpoint implementations

### Development
- **DEVELOPMENT.md** - Development workflows and patterns
- **src/middleware/** - Middleware components
- **src/utils/** - Utility functions

### Deployment
- **Dockerfile** - Production build
- **docker-compose.yml** - Local development
- **README.md** - Deployment section

## Key Features by File

### Authentication
- src/controllers/authController.js - Login/register/refresh
- src/middleware/auth.js - Token verification
- src/utils/redis.js - Token storage

### Rate Limiting
- src/middleware/rateLimiter.js - Rate limit enforcement
- src/utils/redis.js - Redis-backed storage

### Real-time Updates
- src/websocket/wsServer.js - WebSocket server
- src/utils/redis.js - Pub/sub integration
- src/utils/kafka.js - Event streaming

### Logging & Monitoring
- src/utils/logger.js - Structured logging
- src/config/database.js - Health checks
- src/app.js - Health endpoints

### Error Handling
- src/middleware/errorHandler.js - Central error handler
- src/middleware/validator.js - Input validation
- All controllers - Async error wrapping

### Service Integration
- src/controllers/proxyController.js - Downstream proxying
- src/config/index.js - Service configuration
- src/middleware/auth.js - Request forwarding

## Dependencies

### Core Framework
- express@^4.18.2
- body-parser@^1.20.2

### Authentication & Security
- jsonwebtoken@^9.1.2
- bcryptjs@^2.4.3
- helmet@^7.1.0
- cors@^2.8.5

### Real-time & Messaging
- ws@^8.14.2
- kafkajs@^2.2.4

### Data & Caching
- redis@^4.6.11
- pg@^8.11.3
- axios@^1.6.5

### Utilities & Tools
- dotenv@^16.3.1
- winston@^3.11.0
- uuid@^9.0.1
- express-rate-limit@^7.1.5
- rate-limit-redis@^4.1.5
- http-proxy-middleware@^2.0.6

## Endpoints by Category

### Authentication (4)
POST /auth/register
POST /auth/login
POST /auth/refresh-token
POST /auth/logout

### Market Data (3)
GET /api/v1/market/data
GET /api/v1/market/historical
GET /api/v1/market/stats

### Trading (2)
POST /api/v1/trading/execute
POST /api/v1/trading/simulate

### Orders (4)
POST /api/v1/orders
GET /api/v1/orders
GET /api/v1/orders/:orderId
DELETE /api/v1/orders/:orderId

### Portfolio (3)
GET /api/v1/portfolio
GET /api/v1/portfolio/metrics
GET /api/v1/portfolio/history

### Backtesting (4)
POST /api/v1/backtests
GET /api/v1/backtests
GET /api/v1/backtests/:backtestId
GET /api/v1/backtests/:backtestId/results

### System (3)
GET /health
GET /ready
GET /version

## Configuration Files

### Environment Template
- .env.example - All configurable variables

### Deployment
- Dockerfile - Production-ready build
- docker-compose.yml - Development environment
- package.json - Dependencies and scripts

### Git
- .gitignore - Files to exclude from version control

## Scripts

```bash
npm start           # Start production server
npm run dev         # Start with auto-reload
npm test            # Run tests
npm run lint        # Run ESLint
npm run health      # Check health endpoint
```

## Getting Help

1. **Quick Start**: See QUICKSTART.md
2. **API Help**: See API.md
3. **Development**: See DEVELOPMENT.md
4. **Overview**: See README.md
5. **Code**: Browse src/ directory with this index

## Production Checklist

- [ ] Set JWT_SECRET in .env
- [ ] Set JWT_REFRESH_SECRET in .env
- [ ] Configure all downstream service URLs
- [ ] Set up PostgreSQL database
- [ ] Set up Redis instance
- [ ] Set up Kafka brokers
- [ ] Configure CORS_ORIGIN
- [ ] Set LOG_LEVEL=warn
- [ ] Enable rate limiting in production
- [ ] Use docker-compose or Kubernetes for deployment
- [ ] Set up monitoring and alerting
- [ ] Configure log aggregation
- [ ] Set up database backups
- [ ] Enable HTTPS with reverse proxy

## File Statistics

- Total Files: 28
- JavaScript Files: 17
- Configuration Files: 4
- Documentation Files: 5
- Test Files: 3
- Total Lines of Code: ~4,500+
