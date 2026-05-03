import app from './app.js';
import { config } from './config/index.js';
import { initializeDatabase } from './config/database.js';
import { initializeKafka, subscribeTrades, disconnectKafka } from './utils/kafka.js';
import { initializeRedis, disconnectRedis, publishEvent } from './utils/redis.js';
import * as portfolioService from './services/portfolioService.js';
import * as riskService from './services/riskService.js';
import logger from './utils/logger.js';

let server;

/**
 * Initialize the application
 */
async function initialize() {
  try {
    logger.info('Starting Portfolio Service', {
      port: config.port,
      nodeEnv: config.nodeEnv,
    });

    // Initialize database
    logger.info('Initializing database...');
    await initializeDatabase();
    logger.info('Database initialized successfully');

    // Initialize Redis
    logger.info('Initializing Redis...');
    await initializeRedis();
    logger.info('Redis initialized successfully');

    // Initialize Kafka
    logger.info('Initializing Kafka...');
    await initializeKafka();
    logger.info('Kafka initialized successfully');

    // Subscribe to trade events
    logger.info('Subscribing to trade events...');
    await subscribeTrades(async (tradeEvent) => {
      try {
        const result = await portfolioService.processTradeFill(tradeEvent);
        logger.info('Trade processed successfully', { symbol: tradeEvent.symbol });

        // Check risk thresholds
        const alerts = await riskService.checkRiskThresholds(tradeEvent.userId);
        if (alerts.length > 0) {
          logger.warn('Risk alerts triggered', { userId: tradeEvent.userId, alertCount: alerts.length });
          await publishEvent('portfolio:risk-alerts', {
            userId: tradeEvent.userId,
            alerts,
          });
        }
      } catch (error) {
        logger.error('Error processing trade event', error);
      }
    });

    // Start daily snapshot job (every day at 23:59:59)
    if (config.features.dailySnapshots) {
      startDailySnapshotJob();
    }

    // Start HTTP server
    server = app.listen(config.port, () => {
      logger.info(`Portfolio Service listening on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
    });
  } catch (error) {
    logger.error('Failed to initialize application', error);
    process.exit(1);
  }
}

/**
 * Schedule daily portfolio snapshots
 */
function startDailySnapshotJob() {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  tomorrow.setHours(23, 59, 59, 0);

  const timeUntilNextRun = tomorrow.getTime() - now.getTime();

  setTimeout(async () => {
    try {
      logger.info('Running daily snapshot job...');
      // In production, you'd query all active users and create snapshots
      // For now, this is a placeholder
      logger.info('Daily snapshot job completed');
      startDailySnapshotJob();
    } catch (error) {
      logger.error('Daily snapshot job failed', error);
      startDailySnapshotJob();
    }
  }, timeUntilNextRun);

  logger.info('Daily snapshot job scheduled', { nextRunIn: Math.round(timeUntilNextRun / 1000) });
}

/**
 * Graceful shutdown
 */
async function shutdown() {
  logger.info('Shutting down Portfolio Service...');

  try {
    if (server) {
      server.close(() => {
        logger.info('HTTP server closed');
      });
    }

    await disconnectKafka();
    await disconnectRedis();

    logger.info('Portfolio Service shut down successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', error);
    process.exit(1);
  }
}

// Handle signals
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Start the application
initialize();
