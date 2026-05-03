import { query } from '../config/database.js';
import logger from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Create a new transaction
 */
export async function createTransaction(userId, transactionData) {
  try {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO transactions (
        id, user_id, symbol, side, quantity, price, fees, realized_pnl, strategy_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        id,
        userId,
        transactionData.symbol,
        transactionData.side,
        transactionData.quantity,
        transactionData.price,
        transactionData.fees || 0,
        transactionData.realizedPnl || null,
        transactionData.strategyId || null,
      ]
    );
    return result.rows[0];
  } catch (error) {
    logger.error('Error creating transaction', { userId, error });
    throw error;
  }
}

/**
 * Get transactions for a user with pagination
 */
export async function getTransactionsByUserId(userId, limit = 100, offset = 0) {
  try {
    const countResult = await query(
      `SELECT COUNT(*) as total FROM transactions WHERE user_id = $1`,
      [userId]
    );

    const result = await query(
      `SELECT * FROM transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    return {
      transactions: result.rows,
      total: parseInt(countResult.rows[0].total),
      limit,
      offset,
    };
  } catch (error) {
    logger.error('Error getting transactions for user', { userId, error });
    throw error;
  }
}

/**
 * Get transactions for a symbol
 */
export async function getTransactionsBySymbol(userId, symbol) {
  try {
    const result = await query(
      `SELECT * FROM transactions
       WHERE user_id = $1 AND symbol = $2
       ORDER BY created_at ASC`,
      [userId, symbol]
    );
    return result.rows;
  } catch (error) {
    logger.error('Error getting transactions by symbol', { userId, symbol, error });
    throw error;
  }
}

/**
 * Get transactions within a date range
 */
export async function getTransactionsByDateRange(userId, startDate, endDate) {
  try {
    const result = await query(
      `SELECT * FROM transactions
       WHERE user_id = $1 AND created_at >= $2 AND created_at < $3
       ORDER BY created_at DESC`,
      [userId, startDate, endDate]
    );
    return result.rows;
  } catch (error) {
    logger.error('Error getting transactions by date range', { userId, error });
    throw error;
  }
}

/**
 * Update transaction realized PnL (after closing position)
 */
export async function updateRealizedPnL(transactionId, realizedPnL) {
  try {
    const result = await query(
      `UPDATE transactions SET
        realized_pnl = $2,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [transactionId, realizedPnL]
    );
    return result.rows[0];
  } catch (error) {
    logger.error('Error updating realized PnL', { transactionId, error });
    throw error;
  }
}

/**
 * Get total fees paid
 */
export async function getTotalFees(userId) {
  try {
    const result = await query(
      `SELECT COALESCE(SUM(fees), 0) as total_fees FROM transactions WHERE user_id = $1`,
      [userId]
    );
    return parseFloat(result.rows[0].total_fees) || 0;
  } catch (error) {
    logger.error('Error calculating total fees', { userId, error });
    throw error;
  }
}

/**
 * Get total realized PnL
 */
export async function getTotalRealizedPnL(userId) {
  try {
    const result = await query(
      `SELECT COALESCE(SUM(realized_pnl), 0) as total_realized_pnl
       FROM transactions
       WHERE user_id = $1 AND realized_pnl IS NOT NULL`,
      [userId]
    );
    return parseFloat(result.rows[0].total_realized_pnl) || 0;
  } catch (error) {
    logger.error('Error calculating total realized PnL', { userId, error });
    throw error;
  }
}

/**
 * Get transactions by strategy
 */
export async function getTransactionsByStrategy(userId, strategyId, limit = 50) {
  try {
    const result = await query(
      `SELECT * FROM transactions
       WHERE user_id = $1 AND strategy_id = $2
       ORDER BY created_at DESC
       LIMIT $3`,
      [userId, strategyId, limit]
    );
    return result.rows;
  } catch (error) {
    logger.error('Error getting transactions by strategy', { userId, strategyId, error });
    throw error;
  }
}

/**
 * Get trade statistics
 */
export async function getTradeStatistics(userId, days = 30) {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const result = await query(
      `SELECT
        COUNT(*) as total_trades,
        SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END) as winning_trades,
        SUM(CASE WHEN realized_pnl < 0 THEN 1 ELSE 0 END) as losing_trades,
        SUM(CASE WHEN realized_pnl IS NOT NULL THEN realized_pnl ELSE 0 END) as total_realized_pnl,
        AVG(CASE WHEN realized_pnl > 0 THEN realized_pnl END) as avg_win,
        AVG(CASE WHEN realized_pnl < 0 THEN realized_pnl END) as avg_loss
       FROM transactions
       WHERE user_id = $1 AND created_at >= $2`,
      [userId, startDate]
    );

    return result.rows[0];
  } catch (error) {
    logger.error('Error getting trade statistics', { userId, error });
    throw error;
  }
}

export default {
  createTransaction,
  getTransactionsByUserId,
  getTransactionsBySymbol,
  getTransactionsByDateRange,
  updateRealizedPnL,
  getTotalFees,
  getTotalRealizedPnL,
  getTransactionsByStrategy,
  getTradeStatistics,
};
