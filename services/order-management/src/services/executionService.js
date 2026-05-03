import * as orderModel from '../models/order.js';
import * as orderService from './orderService.js';
import config from '../config/index.js';
import logger from '../utils/logger.js';

/**
 * Generate realistic slippage based on order size and market conditions
 */
function calculateSlippage(quantity, basePrice, side) {
  // Slippage increases with order size (more pressure on the order book)
  const sizeMultiplier = Math.min(Math.sqrt(quantity / 1000), 2);
  const baseSlippage = config.TRADING.maxSlippage * sizeMultiplier;

  // Add randomness to simulate market conditions
  const randomFactor = (Math.random() - 0.5) * 2; // -1 to 1
  const slippage = baseSlippage * (1 + randomFactor * 0.5);

  // Direction depends on side
  const direction = side.toUpperCase() === 'BUY' ? 1 : -1;

  return basePrice * (1 + (slippage / 100) * direction);
}

/**
 * Determine fill quantity - may be partial
 */
function determineFillQuantity(order) {
  const { quantity, filled_quantity } = order;
  const remaining = parseFloat(quantity) - parseFloat(filled_quantity || 0);

  // Probability of partial fill
  if (Math.random() < config.TRADING.partialFillProbability && remaining > 100) {
    // Partial fill: 30% to 80% of remaining quantity
    const fillRatio = 0.3 + Math.random() * 0.5;
    return Math.floor(remaining * fillRatio);
  }

  // Full fill of remaining quantity
  return remaining;
}

/**
 * Simulate order execution with realistic market behavior
 */
export async function executeOrder(order) {
  try {
    if (!config.TRADING.paperTradingMode) {
      throw new Error('Paper trading mode is disabled');
    }

    logger.info(`Executing order: ${order.id}`, {
      orderId: order.id,
      symbol: order.symbol,
      side: order.side,
      quantity: order.quantity,
    });

    // Check if order is in executable state
    if (!['PENDING', 'SUBMITTED', 'PARTIALLY_FILLED'].includes(order.status)) {
      logger.warn(`Order ${order.id} is not in executable state: ${order.status}`);
      return null;
    }

    // Simulate fill delay
    const delay = config.TRADING.fillDelayMs + Math.random() * config.TRADING.fillDelayMs;
    await new Promise((resolve) => setTimeout(resolve, delay));

    // Calculate fill price with slippage
    const basePrice = parseFloat(order.price || 100); // Default to $100 for market orders
    const fillPrice = calculateSlippage(order.quantity, basePrice, order.side);

    // Determine fill quantity
    const fillQuantity = determineFillQuantity(order);

    // Record the fill
    const filledOrder = await orderService.fillOrder(
      order.id,
      fillQuantity,
      fillPrice.toFixed(8)
    );

    logger.info(`Order executed: ${order.id}`, {
      orderId: order.id,
      fillQuantity,
      fillPrice: fillPrice.toFixed(8),
      totalFilled: filledOrder.filled_quantity,
      status: filledOrder.status,
      slippage: `${(((fillPrice - basePrice) / basePrice) * 100).toFixed(3)}%`,
    });

    return filledOrder;
  } catch (error) {
    logger.error(`Failed to execute order ${order.id}`, error);
    throw error;
  }
}

/**
 * Process order queue - executes all pending orders
 */
export async function processOrderQueue() {
  try {
    logger.info('Processing order queue...');

    // Get all pending orders
    const query = `
      SELECT * FROM orders
      WHERE status IN ('PENDING', 'SUBMITTED', 'PARTIALLY_FILLED')
      ORDER BY created_at ASC
      LIMIT 50;
    `;

    const pool = (await import('../config/database.js')).default;
    const result = await pool.query(query);
    const pendingOrders = result.rows;

    if (pendingOrders.length === 0) {
      logger.debug('No pending orders in queue');
      return { processed: 0, successful: 0, failed: 0 };
    }

    logger.info(`Found ${pendingOrders.length} pending orders`);

    const stats = { processed: 0, successful: 0, failed: 0 };

    // Process orders concurrently with controlled parallelism
    const batchSize = 5;
    for (let i = 0; i < pendingOrders.length; i += batchSize) {
      const batch = pendingOrders.slice(i, i + batchSize);
      const promises = batch.map((order) =>
        executeOrder(order)
          .then(() => {
            stats.successful++;
          })
          .catch((error) => {
            logger.error(`Failed to execute order ${order.id}`, error);
            stats.failed++;
          })
      );

      await Promise.all(promises);
      stats.processed += batch.length;
    }

    logger.info('Order queue processing complete', stats);
    return stats;
  } catch (error) {
    logger.error('Failed to process order queue', error);
    throw error;
  }
}

/**
 * Simulate market data for testing
 */
export function simulateMarketData(symbol) {
  // Simulate price movements with random walk
  const basePrice = 100 + Math.random() * 200;
  const volatility = 0.02 + Math.random() * 0.03; // 2-5% volatility
  const bid = basePrice * (1 - volatility / 2);
  const ask = basePrice * (1 + volatility / 2);
  const lastPrice = bid + Math.random() * (ask - bid);

  return {
    symbol: symbol.toUpperCase(),
    bid: bid.toFixed(8),
    ask: ask.toFixed(8),
    last: lastPrice.toFixed(8),
    spread: (ask - bid).toFixed(8),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Start order execution scheduler
 */
export function startExecutionScheduler(intervalMs = 5000) {
  logger.info(`Starting order execution scheduler (interval: ${intervalMs}ms)`);

  const schedulerId = setInterval(async () => {
    try {
      await processOrderQueue();
    } catch (error) {
      logger.error('Execution scheduler error', error);
    }
  }, intervalMs);

  // Return function to stop scheduler
  return () => {
    clearInterval(schedulerId);
    logger.info('Order execution scheduler stopped');
  };
}

/**
 * Start order retry scheduler
 */
export function startRetryScheduler(intervalMs = 60000) {
  logger.info(`Starting order retry scheduler (interval: ${intervalMs}ms)`);

  const schedulerId = setInterval(async () => {
    try {
      await orderService.retryFailedOrders();
    } catch (error) {
      logger.error('Retry scheduler error', error);
    }
  }, intervalMs);

  // Return function to stop scheduler
  return () => {
    clearInterval(schedulerId);
    logger.info('Order retry scheduler stopped');
  };
}
