import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bodyParser from 'body-parser';
import { v4 as uuidv4 } from 'uuid';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import apiRoutes from './routes/api.js';

const app = express();

// Add correlation ID middleware
app.use((req, res, next) => {
  req.correlationId = req.headers['x-correlation-id'] || uuidv4();
  res.setHeader('x-correlation-id', req.correlationId);
  next();
});

// Request logging middleware
app.use((req, res, next) => {
  const startTime = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.http('HTTP request', {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      userId: req.user?.userId,
    });
  });

  next();
});

// Security middleware
app.use(helmet());

// CORS middleware
app.use(cors({
  origin: config.cors.origin,
  credentials: config.cors.credentials,
  methods: config.cors.methods,
  allowedHeaders: config.cors.allowedHeaders,
}));

// Body parser middleware
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));

// Health check endpoint (no auth required)
app.get('/health', async (req, res) => {
  const correlationId = req.correlationId;

  try {
    const { checkDatabaseHealth } = await import('./config/database.js');
    const { checkRedisHealth } = await import('./utils/redis.js');

    const [dbHealth, redisHealth] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
    ]);

    const isHealthy = dbHealth.healthy && redisHealth.healthy;
    const statusCode = isHealthy ? 200 : 503;

    res.status(statusCode).json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      services: {
        database: dbHealth,
        redis: redisHealth,
      },
      uptime: process.uptime(),
      correlationId,
    });
  } catch (error) {
    logger.error('Health check error', {
      correlationId,
      error: error.message,
    });

    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
      correlationId,
    });
  }
});

// Readiness check endpoint (no auth required)
app.get('/ready', (req, res) => {
  const correlationId = req.correlationId;
  res.status(200).json({
    status: 'ready',
    timestamp: new Date().toISOString(),
    correlationId,
  });
});

// Version endpoint (no auth required)
app.get('/version', (req, res) => {
  res.json({
    name: 'api-gateway',
    version: '1.0.0',
    environment: config.nodeEnv,
  });
});

// Routes
app.use('/auth', authRoutes);
app.use('/api/v1', apiRoutes);

// 404 handler
app.use((req, res) => {
  const correlationId = req.correlationId;
  logger.warn('Not found', {
    correlationId,
    method: req.method,
    path: req.path,
  });

  res.status(404).json({
    error: {
      code: 404,
      message: 'Not found',
    },
    correlationId,
  });
});

// Error handler (must be last)
app.use(errorHandler);

export default app;
