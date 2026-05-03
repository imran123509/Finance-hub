import dotenv from 'dotenv';

dotenv.config();

export default {
  // Server
  PORT: process.env.PORT || 3001,
  NODE_ENV: process.env.NODE_ENV || 'development',

  // PostgreSQL
  DATABASE: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'order_management',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },

  // Redis
  REDIS: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    db: process.env.REDIS_DB || 0,
    retryStrategy: (times) => Math.min(times * 50, 2000),
  },

  // Kafka
  KAFKA: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    clientId: process.env.KAFKA_CLIENT_ID || 'order-management-service',
    connectionTimeout: 10000,
    requestTimeout: 30000,
  },

  // Kafka Topics
  KAFKA_TOPICS: {
    ORDERS: 'orders',
    TRADES: 'trades',
    FILLS: 'fills',
  },

  // Trading
  TRADING: {
    // Paper trading mode
    paperTradingMode: process.env.PAPER_TRADING_MODE !== 'false',
    // Max slippage percentage (0.01 = 0.01%)
    maxSlippage: parseFloat(process.env.MAX_SLIPPAGE || '0.05'),
    // Order fill delay in milliseconds
    fillDelayMs: parseInt(process.env.FILL_DELAY_MS || '1000'),
    // Partial fill probability (0-1)
    partialFillProbability: parseFloat(process.env.PARTIAL_FILL_PROBABILITY || '0.3'),
    // Max retry attempts for failed orders
    maxRetryAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS || '3'),
    // Exponential backoff base in milliseconds
    retryBackoffBaseMs: parseInt(process.env.RETRY_BACKOFF_BASE_MS || '1000'),
  },

  // Risk Management
  RISK: {
    maxOrderSize: parseFloat(process.env.MAX_ORDER_SIZE || '1000000'),
    maxPositionSize: parseFloat(process.env.MAX_POSITION_SIZE || '5000000'),
    maxDailyLoss: parseFloat(process.env.MAX_DAILY_LOSS || '100000'),
  },

  // Logging
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
};
