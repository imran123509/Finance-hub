import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server
  port: process.env.PORT || 3002,
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432'),
    database: process.env.POSTGRES_DB || 'finance_hub',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0'),
    retryStrategy: (times) => Math.min(times * 50, 2000),
  },

  // Kafka
  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    clientId: 'portfolio-service',
    connectionTimeout: 10000,
    requestTimeout: 30000,
    ssl: process.env.KAFKA_SSL === 'true',
    sasl:
      process.env.KAFKA_SASL_MECHANISM &&
      process.env.KAFKA_SASL_USERNAME &&
      process.env.KAFKA_SASL_PASSWORD
        ? {
            mechanism: process.env.KAFKA_SASL_MECHANISM,
            username: process.env.KAFKA_SASL_USERNAME,
            password: process.env.KAFKA_SASL_PASSWORD,
          }
        : null,
  },

  // Topics
  topics: {
    trades: process.env.KAFKA_TOPIC_TRADES || 'trades',
    portfolioUpdates: process.env.KAFKA_TOPIC_PORTFOLIO_UPDATES || 'portfolio-updates',
    riskAlerts: process.env.KAFKA_TOPIC_RISK_ALERTS || 'risk-alerts',
  },

  // Feature flags
  features: {
    dailySnapshots: process.env.FEATURE_DAILY_SNAPSHOTS !== 'false',
    riskMonitoring: process.env.FEATURE_RISK_MONITORING !== 'false',
    analyticsEngine: process.env.FEATURE_ANALYTICS_ENGINE !== 'false',
  },

  // Risk thresholds
  risk: {
    maxConcentration: parseFloat(process.env.RISK_MAX_CONCENTRATION || '0.25'),
    maxDrawdown: parseFloat(process.env.RISK_MAX_DRAWDOWN || '0.20'),
    varConfidence: parseFloat(process.env.RISK_VAR_CONFIDENCE || '0.95'),
    varHistoryDays: parseInt(process.env.RISK_VAR_HISTORY_DAYS || '252'),
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
  },
};

export default config;
