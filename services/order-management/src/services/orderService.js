import * as orderModel from '../models/order.js';
import { sendMessage } from '../utils/kafka.js';
import { cacheOrderState, publishOrderEvent } from '../utils/redis.js';
import config from '../config/index.js';
import logger from '../utils/logger.js';

/**
 * Validate order before placement
 */
function validateOrder(orderData) {
  const { symbol, side, type, quantity, price, userId } = orderData;

  if (!userId) throw new Error('User ID is required');
  if (!symbol || symbol.trim() === '') throw new Error('Symbol is required');
  if (!['BUY', 'SELL'].includes(side?.toUpperCase())) {
    throw new Error('Side must be BUY or SELL');
  }
  if (!['MARKET', 'LIMIT', 'STOP_LOSS'].includes(type?.toUpperCase())) {
    throw new Error('Type must be MARKET, LIMIT, or STOP_LOSS');
  }
  if (!quantity || quantity <= 0) {
    throw new Error('Quantity must be positive');
  }
  if (['LIMIT', 'STOP_LOSS'].includes(type?.toUpperCase()) && (!price || price <= 0)) {
    throw new Error('Price is required for LIMIT and STOP_LOSS orders');
  }

  return true;
}

/**
 * Perform risk checks
 */
async function performRiskChecks(orderData) {
  const { userId, symbol, side, quantity, price } = orderData;

  // Max order size check
  const orderValue = parseFloat(quantity) * (parseFloat(price) || 100); // Assume $100 for market orders
  if (orderValue > config.RISK.maxOrderSize) {
    throw new Error(
      `Order value $${orderValue.toFixed(2)} exceeds max allowed $${config.RISK.maxOrderSize}`
    );
  }

  // Get user's active position in this symbol
  const userOrders = await orderModel.getActiveOrdersByUser(userId);
  const userPosition = userOrders
    .filter((o) => o.symbol === symbol.toUpperCase())
    .reduce((sum, o) => {
      const qty = parseFloat(o.filled_quantity || 0);
      return sum + (o.side === 'BUY' ? qty : -qty);
    }, 0);

  // Check position size after this order
  const newPosition = userPosition + (side.toUpperCase() === 'BUY' ? parseFloat(quantity) : -parseFloat(quantity));
  if (Math.abs(newPosition) > config.RISK.maxPositionSize) {
    throw new Error(
      `Order would exceed max position size of ${config.RISK.maxPositionSize}`
    );
  }

  logger.info('Risk checks passed', {
    userId,
    symbol,
    orderValue,
    userPosition,
    newPosition,
  });
}

/**
 * Place order - main entry point
 */
export async function placeOrder(orderData) {
  try {
    // Validate
    validateOrder(orderData);

    // Risk checks
    await performRiskChecks(orderData);

    // Create order
    const order = await orderModel.createOrder(orderData);

    // Update status to SUBMITTED
    const submittedOrder = await orderModel.updateOrderStatus(order.id, 'SUBMITTED');

    // Cache order state
    await cacheOrderState(order.id, submittedOrder);

    // Publish to Kafka for downstream processing
    await sendMessage(config.KAFKA_TOPICS.ORDERS, [
      {
        key: order.id,
        orderId: submittedOrder.id,
        userId: submittedOrder.user_id,
        symbol: submittedOrder.symbol,
        side: submittedOrder.side,
        type: submittedOrder.type,
        quantity: submittedOrder.quantity,
        price: submittedOrder.price,
        strategyId: submittedOrder.strategy_id,
        status: submittedOrder.status,
        timestamp: new Date().toISOString(),
      },
    ]);

    // Publish to Redis for real-time updates
    await publishOrderEvent(`order:${order.id}:events`, {
      orderId: order.id,
      event: 'ORDER_PLACED',
      status: submittedOrder.status,
      timestamp: new Date().toISOString(),
    });

    logger.info('Order placed successfully', {
      orderId: order.id,
      userId: orderData.userId,
      symbol: orderData.symbol,
    });

    return submittedOrder;
  } catch (error) {
    logger.error('Failed to place order', error);
    throw error;
  }
}

/**
 * Cancel order
 */
export async function cancelOrder(orderId, userId, reason = null) {
  try {
    // Get order to verify ownership
    const order = await orderModel.getOrderById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    if (order.user_id !== userId) throw new Error('Unauthorized');

    // Check if order is in cancellable state
    const cancellableStatuses = ['PENDING', 'SUBMITTED', 'PARTIALLY_FILLED'];
    if (!cancellableStatuses.includes(order.status)) {
      throw new Error(`Cannot cancel order in ${order.status} status`);
    }

    // Cancel order
    const cancelledOrder = await orderModel.cancelOrder(orderId, reason);

    // Publish cancellation event
    await publishOrderEvent(`order:${orderId}:events`, {
      orderId,
      event: 'ORDER_CANCELLED',
      status: 'CANCELLED',
      reason,
      timestamp: new Date().toISOString(),
    });

    logger.info('Order cancelled', { orderId, userId, reason });
    return cancelledOrder;
  } catch (error) {
    logger.error(`Failed to cancel order ${orderId}`, error);
    throw error;
  }
}

/**
 * Process order fill
 */
export async function fillOrder(orderId, fillQuantity, fillPrice) {
  try {
    const order = await orderModel.getOrderById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    // Calculate average fill price
    const totalFilled = parseFloat(order.filled_quantity || 0) + parseFloat(fillQuantity);
    const totalCost =
      (parseFloat(order.avg_fill_price || 0) * parseFloat(order.filled_quantity || 0)) +
      (parseFloat(fillPrice) * parseFloat(fillQuantity));
    const avgFillPrice = totalFilled > 0 ? totalCost / totalFilled : fillPrice;

    // Update order
    const updatedOrder = await orderModel.updateOrderFill(
      orderId,
      fillQuantity,
      avgFillPrice
    );

    // Create fill record
    await orderModel.createFill({
      orderId,
      userId: order.user_id,
      symbol: order.symbol,
      side: order.side,
      quantity: fillQuantity,
      price: fillPrice,
    });

    // Cache updated order
    await cacheOrderState(orderId, updatedOrder);

    // Publish fill event
    await publishOrderEvent(`order:${orderId}:events`, {
      orderId,
      event: 'ORDER_FILLED',
      filledQuantity: fillQuantity,
      fillPrice,
      totalFilled: updatedOrder.filled_quantity,
      status: updatedOrder.status,
      timestamp: new Date().toISOString(),
    });

    // Publish to Kafka trades topic
    await sendMessage(config.KAFKA_TOPICS.TRADES, [
      {
        key: orderId,
        orderId,
        userId: order.user_id,
        symbol: order.symbol,
        side: order.side,
        quantity: fillQuantity,
        price: fillPrice,
        totalValue: parseFloat(fillQuantity) * parseFloat(fillPrice),
        timestamp: new Date().toISOString(),
      },
    ]);

    logger.info('Order filled', {
      orderId,
      filledQuantity: fillQuantity,
      fillPrice,
      totalFilled: updatedOrder.filled_quantity,
      status: updatedOrder.status,
    });

    return updatedOrder;
  } catch (error) {
    logger.error(`Failed to fill order ${orderId}`, error);
    throw error;
  }
}

/**
 * Retry failed orders with exponential backoff
 */
export async function retryFailedOrders() {
  try {
    const { maxRetryAttempts, retryBackoffBaseMs } = config.TRADING;
    const ordersToRetry = await orderModel.getOrdersPendingRetry(maxRetryAttempts);

    if (ordersToRetry.length === 0) {
      logger.debug('No orders pending retry');
      return { retriedCount: 0, errors: [] };
    }

    logger.info(`Processing ${ordersToRetry.length} orders for retry`);

    const results = { retriedCount: 0, errors: [] };

    for (const order of ordersToRetry) {
      try {
        const retryCount = await orderModel.incrementRetryCount(order.id);
        const backoffTime = retryBackoffBaseMs * Math.pow(2, retryCount - 1);

        logger.info(`Retrying order ${order.id}`, {
          orderId: order.id,
          retryCount,
          backoffTime,
        });

        // Publish retry event to Kafka
        await sendMessage(config.KAFKA_TOPICS.ORDERS, [
          {
            key: order.id,
            orderId: order.id,
            userId: order.user_id,
            symbol: order.symbol,
            side: order.side,
            type: order.type,
            quantity: order.quantity,
            price: order.price,
            strategyId: order.strategy_id,
            status: order.status,
            retryCount,
            timestamp: new Date().toISOString(),
          },
        ]);

        results.retriedCount++;
      } catch (error) {
        results.errors.push({
          orderId: order.id,
          error: error.message,
        });
      }
    }

    logger.info('Order retry processing complete', results);
    return results;
  } catch (error) {
    logger.error('Failed to retry orders', error);
    throw error;
  }
}

/**
 * Get order with fills
 */
export async function getOrderWithFills(orderId) {
  try {
    const order = await orderModel.getOrderById(orderId);
    if (!order) return null;

    const fills = await orderModel.getFillsByOrder(orderId);
    return {
      ...order,
      fills,
    };
  } catch (error) {
    logger.error(`Failed to get order with fills ${orderId}`, error);
    throw error;
  }
}

/**
 * Get order statistics for user
 */
export async function getUserOrderStats(userId) {
  try {
    const orders = await orderModel.getOrdersByUser(userId);

    const stats = {
      totalOrders: orders.length,
      byStatus: {},
      bySymbol: {},
      totalValuePlaced: 0,
      totalValueFilled: 0,
    };

    orders.forEach((order) => {
      // Count by status
      stats.byStatus[order.status] = (stats.byStatus[order.status] || 0) + 1;

      // Count by symbol
      stats.bySymbol[order.symbol] = (stats.bySymbol[order.symbol] || 0) + 1;

      // Calculate values
      const quantity = parseFloat(order.quantity || 0);
      const price = parseFloat(order.price || 100);
      const filledQty = parseFloat(order.filled_quantity || 0);
      const avgFillPrice = parseFloat(order.avg_fill_price || 0);

      stats.totalValuePlaced += quantity * price;
      stats.totalValueFilled += filledQty * avgFillPrice;
    });

    return stats;
  } catch (error) {
    logger.error(`Failed to get order stats for user ${userId}`, error);
    throw error;
  }
}
