import pool from '../config/database.js';
import logger from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Create new order
 */
export async function createOrder({
  userId,
  symbol,
  side,
  type,
  quantity,
  price,
  strategyId,
}) {
  const query = `
    INSERT INTO orders (
      id, user_id, symbol, side, type, quantity, price, status, strategy_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING *;
  `;

  const values = [
    uuidv4(),
    userId,
    symbol.toUpperCase(),
    side.toUpperCase(),
    type.toUpperCase(),
    quantity,
    price,
    'PENDING',
    strategyId,
  ];

  try {
    const result = await pool.query(query, values);
    const order = result.rows[0];
    logger.info(`Order created: ${order.id}`, {
      orderId: order.id,
      userId,
      symbol,
      side,
      quantity,
    });
    return order;
  } catch (error) {
    logger.error('Failed to create order', error);
    throw error;
  }
}

/**
 * Get order by ID
 */
export async function getOrderById(orderId) {
  const query = 'SELECT * FROM orders WHERE id = $1;';

  try {
    const result = await pool.query(query, [orderId]);
    return result.rows[0] || null;
  } catch (error) {
    logger.error(`Failed to get order ${orderId}`, error);
    throw error;
  }
}

/**
 * Get orders by user with optional filters
 */
export async function getOrdersByUser(userId, filters = {}) {
  let query = 'SELECT * FROM orders WHERE user_id = $1';
  const values = [userId];
  let paramCount = 1;

  // Status filter
  if (filters.status) {
    paramCount++;
    query += ` AND status = $${paramCount}`;
    values.push(filters.status);
  }

  // Symbol filter
  if (filters.symbol) {
    paramCount++;
    query += ` AND symbol = $${paramCount}`;
    values.push(filters.symbol.toUpperCase());
  }

  // Date range filter
  if (filters.startDate) {
    paramCount++;
    query += ` AND created_at >= $${paramCount}`;
    values.push(filters.startDate);
  }

  if (filters.endDate) {
    paramCount++;
    query += ` AND created_at <= $${paramCount}`;
    values.push(filters.endDate);
  }

  // Sorting
  const sortBy = filters.sortBy || 'created_at';
  const sortOrder = filters.sortOrder === 'ASC' ? 'ASC' : 'DESC';
  query += ` ORDER BY ${sortBy} ${sortOrder}`;

  // Pagination
  if (filters.limit) {
    paramCount++;
    query += ` LIMIT $${paramCount}`;
    values.push(filters.limit);
  }

  if (filters.offset) {
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    values.push(filters.offset);
  }

  query += ';';

  try {
    const result = await pool.query(query, values);
    return result.rows;
  } catch (error) {
    logger.error(`Failed to get orders for user ${userId}`, error);
    throw error;
  }
}

/**
 * Get active orders (not filled, cancelled, rejected, or expired)
 */
export async function getActiveOrdersByUser(userId) {
  const query = `
    SELECT * FROM orders
    WHERE user_id = $1
    AND status IN ('PENDING', 'SUBMITTED', 'PARTIALLY_FILLED')
    ORDER BY created_at DESC;
  `;

  try {
    const result = await pool.query(query, [userId]);
    return result.rows;
  } catch (error) {
    logger.error(`Failed to get active orders for user ${userId}`, error);
    throw error;
  }
}

/**
 * Update order status
 */
export async function updateOrderStatus(orderId, newStatus, errorMessage = null) {
  const query = `
    UPDATE orders
    SET status = $1, updated_at = CURRENT_TIMESTAMP, error_message = $2
    WHERE id = $3
    RETURNING *;
  `;

  try {
    const result = await pool.query(query, [newStatus, errorMessage, orderId]);
    const order = result.rows[0];

    if (order) {
      logger.info(`Order status updated: ${orderId}`, {
        orderId,
        newStatus,
        errorMessage,
      });

      // Audit log
      await logOrderAudit(orderId, 'STATUS_CHANGE', order.status, newStatus, {
        errorMessage,
      });
    }

    return order;
  } catch (error) {
    logger.error(`Failed to update order status ${orderId}`, error);
    throw error;
  }
}

/**
 * Update order fill information
 */
export async function updateOrderFill(orderId, filledQuantity, avgFillPrice) {
  const query = `
    UPDATE orders
    SET
      filled_quantity = filled_quantity + $1,
      avg_fill_price = $2,
      status = CASE
        WHEN (filled_quantity + $1) >= quantity THEN 'FILLED'
        WHEN (filled_quantity + $1) > 0 THEN 'PARTIALLY_FILLED'
        ELSE status
      END,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $3
    RETURNING *;
  `;

  try {
    const result = await pool.query(query, [filledQuantity, avgFillPrice, orderId]);
    const order = result.rows[0];

    if (order) {
      logger.info(`Order filled: ${orderId}`, {
        orderId,
        filledQuantity,
        avgFillPrice,
        totalFilled: order.filled_quantity,
        status: order.status,
      });

      await logOrderAudit(orderId, 'FILL', null, order.status, {
        filledQuantity,
        avgFillPrice,
      });
    }

    return order;
  } catch (error) {
    logger.error(`Failed to update order fill ${orderId}`, error);
    throw error;
  }
}

/**
 * Cancel order
 */
export async function cancelOrder(orderId, reason = null) {
  const query = `
    UPDATE orders
    SET
      status = 'CANCELLED',
      updated_at = CURRENT_TIMESTAMP,
      error_message = $1
    WHERE id = $2
    AND status IN ('PENDING', 'SUBMITTED', 'PARTIALLY_FILLED')
    RETURNING *;
  `;

  try {
    const result = await pool.query(query, [reason, orderId]);
    const order = result.rows[0];

    if (order) {
      logger.info(`Order cancelled: ${orderId}`, { orderId, reason });
      await logOrderAudit(orderId, 'CANCEL', order.status, 'CANCELLED', {
        reason,
      });
    } else {
      logger.warn(`Cannot cancel order ${orderId} - not in cancellable state`);
    }

    return order;
  } catch (error) {
    logger.error(`Failed to cancel order ${orderId}`, error);
    throw error;
  }
}

/**
 * Increment retry count
 */
export async function incrementRetryCount(orderId) {
  const query = `
    UPDATE orders
    SET retry_count = retry_count + 1
    WHERE id = $1
    RETURNING retry_count;
  `;

  try {
    const result = await pool.query(query, [orderId]);
    return result.rows[0]?.retry_count || 0;
  } catch (error) {
    logger.error(`Failed to increment retry count for ${orderId}`, error);
    throw error;
  }
}

/**
 * Get orders pending retry
 */
export async function getOrdersPendingRetry(maxRetries) {
  const query = `
    SELECT * FROM orders
    WHERE status = 'PENDING'
    AND retry_count < $1
    AND updated_at < NOW() - INTERVAL '1 minute'
    ORDER BY updated_at ASC
    LIMIT 100;
  `;

  try {
    const result = await pool.query(query, [maxRetries]);
    return result.rows;
  } catch (error) {
    logger.error('Failed to get pending retry orders', error);
    throw error;
  }
}

/**
 * Log order audit trail
 */
export async function logOrderAudit(
  orderId,
  action,
  oldStatus,
  newStatus,
  details = {}
) {
  const query = `
    INSERT INTO order_audit (order_id, action, old_status, new_status, details)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id;
  `;

  try {
    await pool.query(query, [
      orderId,
      action,
      oldStatus,
      newStatus,
      JSON.stringify(details),
    ]);
    logger.debug(`Audit log created for order ${orderId}`, {
      orderId,
      action,
      oldStatus,
      newStatus,
    });
  } catch (error) {
    logger.error(`Failed to log audit for order ${orderId}`, error);
  }
}

/**
 * Create fill record
 */
export async function createFill({
  orderId,
  userId,
  symbol,
  side,
  quantity,
  price,
}) {
  const totalValue = parseFloat(quantity) * parseFloat(price);
  const query = `
    INSERT INTO fills (order_id, user_id, symbol, side, quantity, price, total_value)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *;
  `;

  const values = [orderId, userId, symbol.toUpperCase(), side.toUpperCase(), quantity, price, totalValue];

  try {
    const result = await pool.query(query, values);
    const fill = result.rows[0];
    logger.info(`Fill recorded: ${fill.id}`, {
      fillId: fill.id,
      orderId,
      quantity,
      price,
      totalValue,
    });
    return fill;
  } catch (error) {
    logger.error('Failed to create fill record', error);
    throw error;
  }
}

/**
 * Get fills by order
 */
export async function getFillsByOrder(orderId) {
  const query = 'SELECT * FROM fills WHERE order_id = $1 ORDER BY created_at ASC;';

  try {
    const result = await pool.query(query, [orderId]);
    return result.rows;
  } catch (error) {
    logger.error(`Failed to get fills for order ${orderId}`, error);
    throw error;
  }
}
