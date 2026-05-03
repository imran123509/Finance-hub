/**
 * Kafka Topic Configuration for Finance Trading Hub
 * Defines all Kafka topics with their partition and replication settings
 */

const KAFKA_TOPICS = {
  // Market Data Topics
  MARKET_DATA: {
    name: 'market-data',
    partitions: 6,
    replicationFactor: 1,
    config: {
      'retention.ms': 604800000, // 7 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Real-time market data updates (OHLCV, bid-ask)',
  },

  MARKET_DATA_SNAPSHOT: {
    name: 'market-data-snapshot',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'retention.ms': 2592000000, // 30 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Market data snapshots for analysis',
  },

  // Order Topics
  ORDERS: {
    name: 'orders',
    partitions: 6,
    replicationFactor: 1,
    config: {
      'retention.ms': 2592000000, // 30 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Order events (created, updated, filled, cancelled)',
  },

  ORDERS_DLQ: {
    name: 'orders-dlq',
    partitions: 1,
    replicationFactor: 1,
    config: {
      'retention.ms': 7776000000, // 90 days
      'compression.type': 'snappy',
    },
    description: 'Dead letter queue for failed order processing',
  },

  // Trade Topics
  TRADES: {
    name: 'trades',
    partitions: 6,
    replicationFactor: 1,
    config: {
      'retention.ms': 31536000000, // 1 year (compliance requirement)
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Trade execution events with settlement details',
  },

  TRADES_DLQ: {
    name: 'trades-dlq',
    partitions: 1,
    replicationFactor: 1,
    config: {
      'retention.ms': 31536000000, // 1 year
      'compression.type': 'snappy',
    },
    description: 'Dead letter queue for failed trade processing',
  },

  // Portfolio Topics
  PORTFOLIO_UPDATES: {
    name: 'portfolio-updates',
    partitions: 6,
    replicationFactor: 1,
    config: {
      'retention.ms': 2592000000, // 30 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Portfolio changes, holdings updates, performance metrics',
  },

  PORTFOLIO_SNAPSHOTS: {
    name: 'portfolio-snapshots',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'retention.ms': 31536000000, // 1 year
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Daily/periodic portfolio snapshots for historical analysis',
  },

  // Alert Topics
  ALERTS: {
    name: 'alerts',
    partitions: 4,
    replicationFactor: 1,
    config: {
      'retention.ms': 2592000000, // 30 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Price alerts, risk alerts, threshold breaches',
  },

  // Strategy Topics
  STRATEGIES: {
    name: 'strategies',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'retention.ms': 2592000000, // 30 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Strategy deployment, signals, execution events',
  },

  STRATEGY_SIGNALS: {
    name: 'strategy-signals',
    partitions: 6,
    replicationFactor: 1,
    config: {
      'retention.ms': 604800000, // 7 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Real-time trading signals from strategies',
  },

  // Backtesting Topics
  BACKTEST_JOBS: {
    name: 'backtest-jobs',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'retention.ms': 7776000000, // 90 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Backtesting job submissions and progress',
  },

  BACKTEST_RESULTS: {
    name: 'backtest-results',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'retention.ms': 31536000000, // 1 year
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Backtesting results and performance metrics',
  },

  // Risk Management Topics
  RISK_EVENTS: {
    name: 'risk-events',
    partitions: 6,
    replicationFactor: 1,
    config: {
      'retention.ms': 2592000000, // 30 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Risk limit breaches, exposure warnings, VaR updates',
  },

  // System Topics
  SYSTEM_EVENTS: {
    name: 'system-events',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'retention.ms': 604800000, // 7 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'System health, service status, error events',
  },

  AUDIT_LOG: {
    name: 'audit-log',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'retention.ms': 31536000000, // 1 year (compliance requirement)
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Audit trail for compliance and security',
  },

  // Notification Topics
  NOTIFICATIONS: {
    name: 'notifications',
    partitions: 4,
    replicationFactor: 1,
    config: {
      'retention.ms': 604800000, // 7 days
      'compression.type': 'snappy',
      'min.insync.replicas': 1,
    },
    description: 'Email, SMS, and push notifications',
  },

  // Compacted Topics (for state store)
  USER_STATE: {
    name: 'user-state',
    partitions: 1,
    replicationFactor: 1,
    config: {
      'cleanup.policy': 'compact',
      'min.cleanable.dirty.ratio': 0.5,
      'delete.retention.ms': 86400000,
    },
    description: 'User account state (compacted topic)',
  },

  POSITION_STATE: {
    name: 'position-state',
    partitions: 3,
    replicationFactor: 1,
    config: {
      'cleanup.policy': 'compact',
      'min.cleanable.dirty.ratio': 0.5,
      'delete.retention.ms': 86400000,
    },
    description: 'Current position state (compacted topic)',
  },
};

/**
 * Get all topic names as an array
 */
function getTopicNames() {
  return Object.values(KAFKA_TOPICS).map((topic) => topic.name);
}

/**
 * Get topic configuration
 */
function getTopicConfig(topicKey) {
  return KAFKA_TOPICS[topicKey];
}

/**
 * Get topic by name
 */
function getTopicByName(topicName) {
  return Object.values(KAFKA_TOPICS).find((topic) => topic.name === topicName);
}

/**
 * Create topic creation config for kafka-node or similar
 */
function createTopicConfig(topicKey) {
  const topic = KAFKA_TOPICS[topicKey];
  if (!topic) {
    throw new Error(`Topic configuration not found for key: ${topicKey}`);
  }

  return {
    topic: topic.name,
    partitions: topic.partitions,
    replicationFactor: topic.replicationFactor,
    configEntries: Object.entries(topic.config || {}).map(([key, value]) => ({
      name: key,
      value: String(value),
    })),
  };
}

/**
 * Kafka Consumer Group Configuration
 */
const CONSUMER_GROUPS = {
  API_GATEWAY: 'api-gateway-group',
  MARKET_DATA: 'market-data-service-group',
  TRADING_ENGINE: 'trading-engine-group',
  ORDER_MANAGEMENT: 'order-management-group',
  PORTFOLIO_SERVICE: 'portfolio-service-group',
  BACKTESTING: 'backtesting-engine-group',
  NOTIFICATION: 'notification-service-group',
  ANALYTICS: 'analytics-service-group',
  COMPLIANCE: 'compliance-service-group',
};

/**
 * Kafka Producer Configuration
 */
const PRODUCER_CONFIG = {
  acks: -1, // Wait for all in-sync replicas
  compression: 'snappy',
  maxInFlightRequests: 5,
  retries: 3,
  retryBackoffMs: 100,
  timeout: 30000,
  idempotent: true,
};

/**
 * Kafka Consumer Configuration
 */
const CONSUMER_CONFIG = {
  sessionTimeout: 30000,
  heartbeatInterval: 10000,
  autoCommit: false,
  autoCommitInterval: 5000,
  maxWaitTime: 5000,
  maxBytesPerPartition: 1048576, // 1MB
  isolation: 'read_committed',
};

module.exports = {
  // Topic definitions
  KAFKA_TOPICS,

  // Consumer groups
  CONSUMER_GROUPS,

  // Configurations
  PRODUCER_CONFIG,
  CONSUMER_CONFIG,

  // Helper functions
  getTopicNames,
  getTopicConfig,
  getTopicByName,
  createTopicConfig,
};
