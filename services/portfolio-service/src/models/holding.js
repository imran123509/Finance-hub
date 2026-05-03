import { query } from '../config/database.js';
import logger from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Get all holdings for a user
 */
export async function getHoldingsByUserId(userId) {
  try {
    const result = await query(
      `SELECT * FROM holdings
       WHERE user_id = $1 AND quantity > 0
       ORDER BY updated_at DESC`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    logger.error('Error getting holdings for user', { userId, error });
    throw error;
  }
}

/**
 * Get a specific holding
 */
export async function getHolding(userId, symbol) {
  try {
    const result = await query(
      `SELECT * FROM holdings
       WHERE user_id = $1 AND symbol = $2`,
      [userId, symbol]
    );
    return result.rows[0];
  } catch (error) {
    logger.error('Error getting holding', { userId, symbol, error });
    throw error;
  }
}

/**
 * Create or update a holding
 */
export async function upsertHolding(userId, symbol, holdingData) {
  try {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO holdings (
        id, user_id, symbol, quantity, avg_cost, current_price, unrealized_pnl
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (user_id, symbol) DO UPDATE SET
        quantity = $4,
        avg_cost = $5,
        current_price = $6,
        unrealized_pnl = $7,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *`,
      [
        id,
        userId,
        symbol,
        holdingData.quantity,
        holdingData.avgCost,
        holdingData.currentPrice,
        holdingData.unrealizedPnl,
      ]
    );
    return result.rows[0];
  } catch (error) {
    logger.error('Error upserting holding', { userId, symbol, error });
    throw error;
  }
}

/**
 * Update holding quantity and price
 */
export async function updateHolding(userId, symbol, updates) {
  try {
    const allowedFields = ['quantity', 'avg_cost', 'current_price', 'unrealized_pnl'];
    const fields = Object.keys(updates)
      .filter((key) => allowedFields.includes(key))
      .map((key, index) => `${key} = $${index + 3}`);

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    const values = Object.keys(updates)
      .filter((key) => allowedFields.includes(key))
      .map((key) => updates[key]);

    const result = await query(
      `UPDATE holdings SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $1 AND symbol = $2
       RETURNING *`,
      [userId, symbol, ...values]
    );

    return result.rows[0];
  } catch (error) {
    logger.error('Error updating holding', { userId, symbol, error });
    throw error;
  }
}

/**
 * Delete a holding (when quantity reaches 0)
 */
export async function deleteHolding(userId, symbol) {
  try {
    const result = await query(
      `DELETE FROM holdings WHERE user_id = $1 AND symbol = $2 RETURNING *`,
      [userId, symbol]
    );
    return result.rows[0];
  } catch (error) {
    logger.error('Error deleting holding', { userId, symbol, error });
    throw error;
  }
}

/**
 * Get total portfolio value
 */
export async function getTotalPortfolioValue(userId) {
  try {
    const result = await query(
      `SELECT COALESCE(SUM(quantity * current_price), 0) as total_value
       FROM holdings
       WHERE user_id = $1`,
      [userId]
    );
    return parseFloat(result.rows[0].total_value) || 0;
  } catch (error) {
    logger.error('Error calculating total portfolio value', { userId, error });
    throw error;
  }
}

/**
 * Get total unrealized PnL
 */
export async function getTotalUnrealizedPnl(userId) {
  try {
    const result = await query(
      `SELECT COALESCE(SUM(unrealized_pnl), 0) as total_unrealized_pnl
       FROM holdings
       WHERE user_id = $1`,
      [userId]
    );
    return parseFloat(result.rows[0].total_unrealized_pnl) || 0;
  } catch (error) {
    logger.error('Error calculating total unrealized PnL', { userId, error });
    throw error;
  }
}

/**
 * Get holding concentration (percentage of portfolio)
 */
export async function getHoldingConcentration(userId, symbol) {
  try {
    const result = await query(
      `SELECT
        h.quantity * h.current_price as holding_value,
        COALESCE(SUM(h2.quantity * h2.current_price), 0) as total_value
       FROM holdings h
       CROSS JOIN holdings h2
       WHERE h.user_id = $1 AND h.symbol = $2 AND h2.user_id = $1
       GROUP BY h.id, h.quantity, h.current_price`,
      [userId, symbol]
    );

    if (result.rows.length === 0) return 0;

    const { holding_value, total_value } = result.rows[0];
    if (total_value === 0) return 0;

    return parseFloat(holding_value) / parseFloat(total_value);
  } catch (error) {
    logger.error('Error calculating holding concentration', { userId, symbol, error });
    throw error;
  }
}

/**
 * Batch update prices for risk recalculation
 */
export async function updatePricesBatch(userId, priceMap) {
  try {
    const symbols = Object.keys(priceMap);
    if (symbols.length === 0) return [];

    const updates = symbols
      .map((symbol, index) => {
        const price = priceMap[symbol];
        return `($1::uuid, $${index + 2}::varchar, $${index + symbols.length + 2}::decimal)`;
      })
      .join(',');

    const values = [userId, ...symbols, ...symbols.map((s) => priceMap[s])];

    const result = await query(
      `UPDATE holdings SET
        current_price = data.price,
        unrealized_pnl = data.quantity * (data.price - data.avg_cost),
        updated_at = CURRENT_TIMESTAMP
       FROM (VALUES ${updates}) AS data(user_id, symbol, price)
       WHERE holdings.user_id = data.user_id
       AND holdings.symbol = data.symbol
       RETURNING *`,
      values
    );

    return result.rows;
  } catch (error) {
    logger.error('Error batch updating prices', { userId, error });
    throw error;
  }
}

export default {
  getHoldingsByUserId,
  getHolding,
  upsertHolding,
  updateHolding,
  deleteHolding,
  getTotalPortfolioValue,
  getTotalUnrealizedPnl,
  getHoldingConcentration,
  updatePricesBatch,
};
