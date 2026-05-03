import app from './app.js';
import config from './config/index.js';
import logger from './utils/logger.js';
import { initializeDatabase } from './config/database.js';
import { initializeProducer, initializeConsumer, disconnectProducer, disconnectConsumer } from './utils/kafka.js';
import { initializeRedis, disconnectRedis } from './utils/redis.js';
import { startExecutionScheduler, startRetryScheduler } from './services/executionService.js';
import * as orderModel from './models/order.js';

let server;
let stopExecutionScheduler;
let stopRetryScheduler;

/**
 * Initialize all services
 */
async function initializeServices() {
  try {
    logger.info('Initializing services...');

    // Initialize database
    await initializeDatabase();
    logger.info('Database initialized');

    // Initialize Redis
    await initializeRedis();
    logger.info('Redis initialized');

    // Initialize Kafka producer
    await initializeProducer();
    logger.info('Kafka producer initialized');

    // Initialize Kafka consumer for order events
    const handleOrderMessage = async (topic, message) => {
      logger.info(`Processing message from ${topic}`, message);
      // Handle incoming order events from other services
    };

    await initializeConsumer('order-management-consumer', [config.KAFKA_TOPICS.ORDERS], handleOrderMessage);
    logger.info('Kafka consumer initialized');

    // Start execution schedulers
    stopExecutionScheduler = startExecutionScheduler(5000); // Process queue every 5 seconds
    stopRetryScheduler = startRetryScheduler(60000); // Retry failed orders every 60 seconds

    logger.info('All services initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize services', error);
    throw error;
  }
}

/**
 * Graceful shutdown
 */
async function gracefulShutdown() {
  logger.info('Starting graceful shutdown...');

  try {
    // Stop schedulers
    if (stopExecutionScheduler) stopExecutionScheduler();
    if (stopRetryScheduler) stopRetryScheduler();

    // Close HTTP server
    if (server) {
      await new Promise((resolve) => {
        server.close(() => {
          logger.info('HTTP server closed');
          resolve();
        });
      });
    }

    // Disconnect Kafka
    await disconnectProducer();
    await disconnectConsumer();

    // Disconnect Redis
    await disconnectRedis();

    logger.info('Graceful shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', error);
    process.exit(1);
  }
}

/**
 * Start server
 */
async function start() {
  try {
    // Initialize services
    await initializeServices();

    // Start HTTP server
    server = app.listen(config.PORT, () => {
      logger.info(`Order Management Service started on port ${config.PORT}`, {
        port: config.PORT,
        env: config.NODE_ENV,
        paperTradingMode: config.TRADING.paperTradingMode,
      });
    });

    // Graceful shutdown handlers
    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

    // Unhandled rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });

    // Uncaught exception handler
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception', error);
      gracefulShutdown();
    });
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
}

// Start the server
start();
