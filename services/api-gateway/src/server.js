import http from 'http';
import app from './app.js';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { WebSocketServer } from './websocket/wsServer.js';
import { initializeRedis, initializePubSub, closeRedis } from './utils/redis.js';
import { initializeKafka, initializeProducer, closeKafka } from './utils/kafka.js';
import { closePool } from './config/database.js';

let server = null;
let wsServer = null;
let isShuttingDown = false;

const startServer = async () => {
  try {
    logger.info('Starting API Gateway server', {
      service: 'server',
      port: config.port,
      environment: config.nodeEnv,
    });

    // Initialize external services
    try {
      logger.info('Initializing Redis', { service: 'server' });
      await initializeRedis();
      await initializePubSub();
    } catch (error) {
      logger.warn('Redis initialization failed, continuing', {
        service: 'server',
        error: error.message,
      });
    }

    try {
      logger.info('Initializing Kafka', { service: 'server' });
      await initializeKafka();
      await initializeProducer();
    } catch (error) {
      logger.warn('Kafka initialization failed, continuing', {
        service: 'server',
        error: error.message,
      });
    }

    // Create HTTP server
    server = http.createServer(app);

    // Initialize WebSocket server
    wsServer = new WebSocketServer(server);

    // Start listening
    await new Promise((resolve, reject) => {
      server.listen(config.port, '0.0.0.0', () => {
        logger.info('API Gateway server started', {
          service: 'server',
          port: config.port,
          url: `http://0.0.0.0:${config.port}`,
          websocketUrl: `ws://0.0.0.0:${config.port}`,
        });
        resolve();
      });

      server.on('error', (error) => {
        logger.error('Server error', {
          service: 'server',
          error: error.message,
        });
        reject(error);
      });
    });
  } catch (error) {
    logger.error('Failed to start server', {
      service: 'server',
      error: error.message,
      errorStack: error.stack,
    });
    process.exit(1);
  }
};

const gracefulShutdown = async () => {
  if (isShuttingDown) {
    logger.warn('Shutdown already in progress', { service: 'server' });
    return;
  }

  isShuttingDown = true;
  logger.info('Initiating graceful shutdown', { service: 'server' });

  try {
    // Stop accepting new connections
    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
      });
      logger.info('HTTP server closed', { service: 'server' });
    }

    // Close WebSocket server
    if (wsServer) {
      await wsServer.shutdown();
    }

    // Close database connections
    await closePool();

    // Close Redis connections
    await closeRedis();

    // Close Kafka connections
    await closeKafka();

    logger.info('Graceful shutdown completed', { service: 'server' });
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', {
      service: 'server',
      error: error.message,
    });
    process.exit(1);
  }
};

// Handle shutdown signals
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', {
    service: 'server',
    error: error.message,
    errorStack: error.stack,
  });
  gracefulShutdown();
});

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', {
    service: 'server',
    reason: String(reason),
    promise: promise.toString(),
  });
});

// Start server
startServer();
