/**
 * Event Types for Finance Trading Hub
 * Centralized event type definitions used across all services
 * for Kafka message routing and event-driven architecture
 */

const EVENT_TYPES = {
  // Market Data Events
  MARKET_DATA_UPDATE: 'market_data.update',
  MARKET_DATA_SNAPSHOT: 'market_data.snapshot',
  MARKET_DATA_SYNC: 'market_data.sync',
  PRICE_ALERT_TRIGGERED: 'market_data.price_alert_triggered',

  // Order Events
  ORDER_CREATED: 'order.created',
  ORDER_PLACED: 'order.placed',
  ORDER_ACKNOWLEDGED: 'order.acknowledged',
  ORDER_FILLED: 'order.filled',
  ORDER_PARTIALLY_FILLED: 'order.partially_filled',
  ORDER_CANCELLED: 'order.cancelled',
  ORDER_REJECTED: 'order.rejected',
  ORDER_EXPIRED: 'order.expired',
  ORDER_MODIFIED: 'order.modified',
  ORDER_STATUS_CHANGED: 'order.status_changed',

  // Trade Events
  TRADE_EXECUTED: 'trade.executed',
  TRADE_CONFIRMED: 'trade.confirmed',
  TRADE_SETTLEMENT: 'trade.settlement',
  TRADE_RECONCILIATION: 'trade.reconciliation',

  // Portfolio Events
  PORTFOLIO_UPDATED: 'portfolio.updated',
  PORTFOLIO_SNAPSHOT: 'portfolio.snapshot',
  HOLDING_CREATED: 'portfolio.holding_created',
  HOLDING_UPDATED: 'portfolio.holding_updated',
  HOLDING_SOLD: 'portfolio.holding_sold',
  PORTFOLIO_REBALANCED: 'portfolio.rebalanced',
  PERFORMANCE_CALCULATED: 'portfolio.performance_calculated',

  // Alert Events
  ALERT_TRIGGERED: 'alert.triggered',
  ALERT_CREATED: 'alert.created',
  ALERT_UPDATED: 'alert.updated',
  ALERT_DELETED: 'alert.deleted',
  ALERT_DISMISSED: 'alert.dismissed',

  // Strategy Events
  STRATEGY_DEPLOYED: 'strategy.deployed',
  STRATEGY_STARTED: 'strategy.started',
  STRATEGY_STOPPED: 'strategy.stopped',
  STRATEGY_PAUSED: 'strategy.paused',
  STRATEGY_RESUMED: 'strategy.resumed',
  STRATEGY_UPDATED: 'strategy.updated',
  STRATEGY_DELETED: 'strategy.deleted',
  STRATEGY_EXECUTION: 'strategy.execution',
  STRATEGY_SIGNAL: 'strategy.signal',

  // Backtesting Events
  BACKTEST_QUEUED: 'backtest.queued',
  BACKTEST_STARTED: 'backtest.started',
  BACKTEST_PROGRESS: 'backtest.progress',
  BACKTEST_COMPLETED: 'backtest.completed',
  BACKTEST_FAILED: 'backtest.failed',
  BACKTEST_CANCELLED: 'backtest.cancelled',

  // Risk Management Events
  RISK_LIMIT_WARNING: 'risk.limit_warning',
  RISK_LIMIT_BREACH: 'risk.limit_breach',
  POSITION_LIMIT_WARNING: 'risk.position_limit_warning',
  POSITION_LIMIT_BREACH: 'risk.position_limit_breach',
  LEVERAGE_WARNING: 'risk.leverage_warning',
  LEVERAGE_LIMIT_BREACH: 'risk.leverage_limit_breach',
  CIRCUIT_BREAKER_TRIGGERED: 'risk.circuit_breaker_triggered',

  // User Events
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  USER_LOGIN: 'user.login',
  USER_LOGOUT: 'user.logout',
  USER_AUTHENTICATED: 'user.authenticated',
  USER_PASSWORD_CHANGED: 'user.password_changed',

  // System Events
  SYSTEM_STARTED: 'system.started',
  SYSTEM_STOPPED: 'system.stopped',
  SYSTEM_HEALTH: 'system.health',
  SERVICE_STARTED: 'service.started',
  SERVICE_STOPPED: 'service.stopped',
  SERVICE_ERROR: 'service.error',
  SERVICE_RECOVERED: 'service.recovered',

  // API Events
  API_REQUEST: 'api.request',
  API_RESPONSE: 'api.response',
  API_ERROR: 'api.error',
  API_RATE_LIMIT: 'api.rate_limit',

  // Notification Events
  NOTIFICATION_SENT: 'notification.sent',
  EMAIL_SENT: 'notification.email_sent',
  SMS_SENT: 'notification.sms_sent',
  PUSH_SENT: 'notification.push_sent',

  // Audit Events
  AUDIT_ACTION: 'audit.action',
  AUDIT_LOGIN: 'audit.login',
  AUDIT_DATA_ACCESS: 'audit.data_access',
  AUDIT_CONFIGURATION_CHANGE: 'audit.configuration_change',
};

/**
 * Event severity levels
 */
const EVENT_SEVERITY = {
  INFO: 'info',
  WARNING: 'warning',
  ERROR: 'error',
  CRITICAL: 'critical',
};

/**
 * Event priority levels
 */
const EVENT_PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
};

/**
 * Order status values
 */
const ORDER_STATUS = {
  PENDING: 'pending',
  OPEN: 'open',
  PARTIALLY_FILLED: 'partially_filled',
  FILLED: 'filled',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
};

/**
 * Order type values
 */
const ORDER_TYPE = {
  MARKET: 'market',
  LIMIT: 'limit',
  STOP: 'stop',
  STOP_LIMIT: 'stop_limit',
};

/**
 * Order side values
 */
const ORDER_SIDE = {
  BUY: 'buy',
  SELL: 'sell',
};

/**
 * Strategy status values
 */
const STRATEGY_STATUS = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  PAUSED: 'paused',
  STOPPED: 'stopped',
  ARCHIVED: 'archived',
};

/**
 * Base event structure
 */
class BaseEvent {
  constructor(type, data = {}, options = {}) {
    this.id = options.id || generateEventId();
    this.type = type;
    this.timestamp = options.timestamp || new Date().toISOString();
    this.userId = options.userId || null;
    this.correlationId = options.correlationId || generateCorrelationId();
    this.traceId = options.traceId || null;
    this.data = data;
    this.severity = options.severity || EVENT_SEVERITY.INFO;
    this.priority = options.priority || EVENT_PRIORITY.MEDIUM;
    this.source = options.source || 'unknown';
    this.metadata = options.metadata || {};
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      timestamp: this.timestamp,
      userId: this.userId,
      correlationId: this.correlationId,
      traceId: this.traceId,
      data: this.data,
      severity: this.severity,
      priority: this.priority,
      source: this.source,
      metadata: this.metadata,
    };
  }
}

/**
 * Order event
 */
class OrderEvent extends BaseEvent {
  constructor(type, order, options = {}) {
    super(type, order, options);
    this.source = 'order-service';
  }
}

/**
 * Trade event
 */
class TradeEvent extends BaseEvent {
  constructor(type, trade, options = {}) {
    super(type, trade, options);
    this.source = 'trading-engine';
  }
}

/**
 * Portfolio event
 */
class PortfolioEvent extends BaseEvent {
  constructor(type, portfolio, options = {}) {
    super(type, portfolio, options);
    this.source = 'portfolio-service';
  }
}

/**
 * Market data event
 */
class MarketDataEvent extends BaseEvent {
  constructor(type, marketData, options = {}) {
    super(type, marketData, options);
    this.source = 'market-data-service';
  }
}

/**
 * Strategy event
 */
class StrategyEvent extends BaseEvent {
  constructor(type, strategy, options = {}) {
    super(type, strategy, options);
    this.source = 'strategy-service';
  }
}

/**
 * Alert event
 */
class AlertEvent extends BaseEvent {
  constructor(type, alert, options = {}) {
    super(type, alert, options);
    this.source = 'alert-service';
  }
}

/**
 * Utility functions
 */

function generateEventId() {
  return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function generateCorrelationId() {
  return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

module.exports = {
  // Event types
  EVENT_TYPES,
  EVENT_SEVERITY,
  EVENT_PRIORITY,

  // Status and type enums
  ORDER_STATUS,
  ORDER_TYPE,
  ORDER_SIDE,
  STRATEGY_STATUS,

  // Event classes
  BaseEvent,
  OrderEvent,
  TradeEvent,
  PortfolioEvent,
  MarketDataEvent,
  StrategyEvent,
  AlertEvent,

  // Utility functions
  generateEventId,
  generateCorrelationId,
};
