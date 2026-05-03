import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server Configuration
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  // JWT Configuration
  jwtSecret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-key-change-in-production',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  // Database Configuration
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'finance_hub',
    max: parseInt(process.env.DB_POOL_SIZE || '20', 10),
    idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000', 10),
    connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '5000', 10),
  },

  // Redis Configuration
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
    retryStrategy: (times) => Math.min(times * 50, 2000),
  },

  // Kafka Configuration
  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    clientId: process.env.KAFKA_CLIENT_ID || 'api-gateway',
    connectionTimeout: parseInt(process.env.KAFKA_CONNECTION_TIMEOUT || '30000', 10),
    requestTimeout: parseInt(process.env.KAFKA_REQUEST_TIMEOUT || '30000', 10),
  },

  // Downstream Services Configuration
  services: {
    marketData: {
      url: process.env.MARKET_DATA_URL || 'http://localhost:8001',
      timeout: parseInt(process.env.MARKET_DATA_TIMEOUT || '10000', 10),
    },
    tradingEngine: {
      url: process.env.TRADING_ENGINE_URL || 'http://localhost:8002',
      timeout: parseInt(process.env.TRADING_ENGINE_TIMEOUT || '10000', 10),
    },
    orderManagement: {
      url: process.env.ORDER_MANAGEMENT_URL || 'http://localhost:3001',
      timeout: parseInt(process.env.ORDER_MANAGEMENT_TIMEOUT || '10000', 10),
    },
    portfolio: {
      url: process.env.PORTFOLIO_SERVICE_URL || 'http://localhost:3002',
      timeout: parseInt(process.env.PORTFOLIO_SERVICE_TIMEOUT || '10000', 10),
    },
    backtesting: {
      url: process.env.BACKTESTING_URL || 'http://localhost:8003',
      timeout: parseInt(process.env.BACKTESTING_TIMEOUT || '30000', 10),
    },
  },

  // Rate Limiting Configuration
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10), // 1 minute
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    maxTradingRequests: parseInt(process.env.RATE_LIMIT_MAX_TRADING_REQUESTS || '20', 10),
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
  },

  // CORS Configuration
  cors: {
    origin: (process.env.CORS_ORIGIN || 'http://localhost:3000,http://localhost:3001,http://localhost:3002').split(','),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  },

  // WebSocket Configuration
  websocket: {
    port: parseInt(process.env.WS_PORT || '3000', 10),
    heartbeatInterval: parseInt(process.env.WS_HEARTBEAT_INTERVAL || '30000', 10),
    maxConnections: parseInt(process.env.WS_MAX_CONNECTIONS || '10000', 10),
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
    maxFiles: parseInt(process.env.LOG_MAX_FILES || '30', 10),
    maxSize: process.env.LOG_MAX_SIZE || '10m',
  },

  // Feature Flags
  features: {
    enableMetrics: process.env.ENABLE_METRICS !== 'false',
    enableCaching: process.env.ENABLE_CACHING !== 'false',
    enableRateLimiting: process.env.ENABLE_RATE_LIMITING !== 'false',
  },
};

export default config;
