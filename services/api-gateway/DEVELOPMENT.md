# API Gateway - Development Guide

Complete guide for developing and extending the API Gateway service.

## Project Structure

```
api-gateway/
├── src/
│   ├── config/
│   │   ├── index.js              # Configuration loader
│   │   └── database.js           # PostgreSQL connection pool
│   ├── middleware/
│   │   ├── auth.js               # JWT authentication
│   │   ├── rateLimiter.js        # Rate limiting
│   │   ├── errorHandler.js       # Error handling & logging
│   │   └── validator.js          # Request validation
│   ├── controllers/
│   │   ├── authController.js     # Authentication logic
│   │   └── proxyController.js    # Proxy to downstream services
│   ├── routes/
│   │   ├── auth.js               # Authentication routes
│   │   └── api.js                # API routes
│   ├── websocket/
│   │   └── wsServer.js           # WebSocket server
│   ├── utils/
│   │   ├── logger.js             # Winston logger
│   │   ├── redis.js              # Redis client & pub/sub
│   │   └── kafka.js              # Kafka producer/consumer
│   ├── app.js                    # Express app setup
│   └── server.js                 # Server entry point
├── tests/
│   ├── auth.test.js              # Auth tests
│   ├── middleware.test.js        # Middleware tests
│   └── websocket.test.js         # WebSocket tests
├── package.json                  # Dependencies
├── Dockerfile                    # Docker build
├── docker-compose.yml            # Local dev environment
├── .env.example                  # Environment template
├── .gitignore                    # Git ignore rules
├── README.md                     # Project readme
├── API.md                        # API reference
└── DEVELOPMENT.md               # This file
```

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup Environment

```bash
cp .env.example .env
```

Edit `.env` with your local settings. For development, defaults are usually fine.

### 3. Start Dependencies

Using Docker Compose:

```bash
docker-compose up -d
```

This starts:
- PostgreSQL (port 5432)
- Redis (port 6379)
- Kafka + Zookeeper (port 9092)

### 4. Initialize Database

```bash
npm run db:migrate
```

Create the users table:

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
```

### 5. Start Development Server

```bash
npm run dev
```

The server will start on `http://localhost:3000` with auto-reload enabled.

## Development Workflows

### Adding a New Endpoint

1. Create controller method in `src/controllers/`
2. Create route handler in `src/routes/`
3. Add validation middleware if needed in `src/middleware/validator.js`
4. Add tests in `tests/`

Example:

```javascript
// src/controllers/exampleController.js
import { asyncHandler, ApiError } from '../middleware/errorHandler.js';

export const getExample = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const { id } = req.params;

  try {
    // Your logic here
    res.json({ data: {} });
  } catch (error) {
    logger.error('Error', { correlationId, error: error.message });
    throw new ApiError(500, 'Internal error');
  }
});
```

```javascript
// src/routes/example.js
import express from 'express';
import { getExample } from '../controllers/exampleController.js';

const router = express.Router();
router.get('/:id', getExample);
export default router;
```

### Adding Custom Middleware

1. Create middleware file in `src/middleware/`
2. Export middleware function
3. Use in routes or app

```javascript
// src/middleware/customAuth.js
export const customAuthMiddleware = (req, res, next) => {
  // Custom logic
  next();
};
```

### Working with Databases

#### Query with Parameterized Statements

```javascript
import { query } from '../config/database.js';

// Safe from SQL injection
const result = await query(
  'SELECT * FROM users WHERE email = $1',
  ['user@example.com']
);
```

#### Using Transactions

```javascript
import { getClient } from '../config/database.js';

const client = await getClient();
try {
  await client.query('BEGIN');
  await client.query('INSERT INTO users ...');
  await client.query('INSERT INTO logs ...');
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

### Working with Redis

```javascript
import { redisGet, redisSet, redisPubSub, redisSubscribe } from '../utils/redis.js';

// Cache data
await redisSet('user:123', { id: 123, name: 'John' }, 3600); // 1 hour TTL

// Get cached data
const user = await redisGet('user:123');

// Publish event
await redisPubSub('market-updates', { symbol: 'AAPL', price: 150.25 });

// Subscribe to channel
const unsubscribe = await redisSubscribe('market-updates', (message) => {
  console.log('Received:', message);
});

// Later: unsubscribe
// await unsubscribe();
```

### Working with Kafka

```javascript
import { produceMessage, subscribeToTopic } from '../utils/kafka.js';

// Produce a message
await produceMessage('trading-events', [
  {
    key: 'trade-123',
    value: JSON.stringify({ tradeId: 'trade-123', status: 'filled' }),
  },
]);

// Consume messages
await subscribeToTopic('trading-events', async (message) => {
  console.log('Received trade event:', message);
});
```

### Logging

```javascript
import { logger } from '../utils/logger.js';

// Different log levels
logger.error('Error occurred', { correlationId, error: error.message });
logger.warn('Warning message', { correlationId, data });
logger.info('Info message', { correlationId, data });
logger.debug('Debug message', { correlationId, data });
logger.http('HTTP request', { correlationId, method, path });

// All logs include timestamp and can be JSON formatted
```

### Error Handling

```javascript
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';

export const myEndpoint = asyncHandler(async (req, res) => {
  // asyncHandler automatically catches and forwards errors

  if (!req.body.email) {
    throw new ApiError(400, 'Email is required', { field: 'email' });
  }

  if (userExists) {
    throw new ApiError(409, 'User already exists');
  }

  // Success response
  res.status(201).json({ id: userId });
});
```

### WebSocket Development

```javascript
// Connect from client
const ws = new WebSocket(`ws://localhost:3000?token=${token}`);

// Subscribe to channel
ws.send(JSON.stringify({
  type: 'subscribe',
  channel: 'market-data:AAPL'
}));

// Receive updates
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log('Received:', message);
};

// Send pong on ping
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.type === 'ping') {
    ws.send(JSON.stringify({ type: 'pong' }));
  }
};
```

## Testing

### Run All Tests

```bash
npm test
```

### Run Specific Test File

```bash
npm test tests/auth.test.js
```

### Test Structure

```javascript
import { describe, it, before, after } from 'node:test';
import assert from 'assert';

describe('Feature', () => {
  before(() => {
    // Setup
  });

  after(() => {
    // Cleanup
  });

  it('should do something', async () => {
    // Test
    assert.ok(true);
  });
});
```

## Performance Optimization

### Database

- Connection pooling (default: 20 connections)
- Indexes on frequently queried columns
- Use EXPLAIN to analyze slow queries
- Parameterized queries prevent SQL injection

### Caching

- Redis cache for frequently accessed data
- Cache invalidation on updates
- Set appropriate TTLs

### Rate Limiting

- 100 req/min for general endpoints
- 20 req/min for trading endpoints
- Configure via environment variables

### Logging

- Use `LOG_LEVEL=warn` in production
- Structured JSON format for easy parsing
- Correlation IDs for request tracing

## Debugging

### Enable Debug Logs

```bash
LOG_LEVEL=debug npm run dev
```

### Console Debugging

```javascript
import { logger } from '../utils/logger.js';

logger.debug('Debug info', {
  correlationId: req.correlationId,
  data: myData,
});
```

### Check Service Health

```bash
curl http://localhost:3000/health | jq .
```

## Deployment

### Build Docker Image

```bash
docker build -t finance-hub-api-gateway:1.0.0 .
```

### Run in Production

```bash
docker run -d \
  --name api-gateway \
  -p 3000:3000 \
  --env-file .env.prod \
  -e NODE_ENV=production \
  finance-hub-api-gateway:1.0.0
```

### Health Checks

```bash
# Health endpoint
curl http://localhost:3000/health

# Readiness endpoint
curl http://localhost:3000/ready

# Version endpoint
curl http://localhost:3000/version
```

## Environment Variables

Key variables for different environments:

**Development:**
```
NODE_ENV=development
LOG_LEVEL=debug
ENABLE_RATE_LIMITING=false
```

**Production:**
```
NODE_ENV=production
LOG_LEVEL=warn
ENABLE_RATE_LIMITING=true
JWT_SECRET=<strong-random-key>
JWT_REFRESH_SECRET=<strong-random-key>
```

## Common Issues

### Port Already in Use

```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Database Connection Refused

- Check PostgreSQL is running: `docker-compose ps postgres`
- Check environment variables in `.env`
- Verify `DB_HOST` matches container name

### Redis Connection Refused

- Check Redis is running: `docker-compose ps redis`
- Verify `REDIS_HOST` and `REDIS_PORT` in `.env`

### Kafka Connection Issues

- Check Kafka is running: `docker-compose ps kafka`
- Wait for Kafka to initialize (takes 10-20 seconds)
- Check `KAFKA_BROKERS` in `.env`

## Contributing

### Code Style

- Use ES6+ features
- Async/await preferred over callbacks
- Arrow functions for short functions
- `const`/`let` (no `var`)
- Use ESLint

### Commit Messages

```
feat: Add new feature
fix: Fix bug
refactor: Refactor code
docs: Update documentation
test: Add tests
perf: Performance improvement
```

### Pull Requests

1. Create feature branch: `git checkout -b feature/my-feature`
2. Make changes and commit
3. Push: `git push origin feature/my-feature`
4. Create pull request
5. Ensure tests pass
6. Get code review
7. Merge when approved

## Resources

- [Express.js Documentation](https://expressjs.com)
- [Node.js Best Practices](https://nodejs.org/en/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Redis Documentation](https://redis.io/documentation)
- [Kafka Documentation](https://kafka.apache.org/documentation/)
- [JWT Best Practices](https://tools.ietf.org/html/rfc7519)
- [WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
