import { query } from '../config/database.js';
import logger from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Get or create portfolio metadata
 */
export async function getPortfolioMetadata(userId) {
  try {
    const result = await query(
      `SELECT * FROM portfolio_metadata WHERE user_id = $1`,
      [userId]
    );

    if (result.rows.length > 0) {
      return result.rows[0];
    }

    return null;
  } catch (error) {
    logger.error('Error getting portfolio metadata', { userId, error });
    throw error;
  }
}

/**
 * Initialize portfolio metadata
 */
export async function initializePortfolio(userId, initialCash) {
  try {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO portfolio_metadata (
        id, user_id, initial_cash, high_water_mark
      ) VALUES ($1, $2, $3, $4)
      ON CONFLICT (user_id) DO NOTHING
      RETURNING *`,
      [id, userId, initialCash, initialCash]
    );

    return result.rows[0] || (await getPortfolioMetadata(userId));
  } catch (error) {
    logger.error('Error initializing portfolio', { userId, error });
    throw error;
  }
}

/**
 * Update high water mark (peak portfolio value)
 */
export async function updateHighWaterMark(userId, totalValue) {
  try {
    const result = await query(
      `UPDATE portfolio_metadata
       SET high_water_mark = $2, peak_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $1 AND $2 > high_water_mark
       RETURNING *`,
      [userId, totalValue]
    );

    return result.rows[0];
  } catch (error) {
    logger.error('Error updating high water mark', { userId, error });
    throw error;
  }
}

/**
 * Create a portfolio snapshot
 */
export async function createSnapshot(userId, snapshotData) {
  try {
    const id = uuidv4();
    const snapshotDate = snapshotData.snapshotDate || new Date().toISOString().split('T')[0];

    const result = await query(
      `INSERT INTO portfolio_snapshots (
        id, user_id, total_value, cash, invested, total_pnl, total_return, snapshot_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (user_id, snapshot_date) DO UPDATE SET
        total_value = $3,
        cash = $4,
        invested = $5,
        total_pnl = $6,
        total_return = $7,
        created_at = CURRENT_TIMESTAMP
      RETURNING *`,
      [
        id,
        userId,
        snapshotData.totalValue,
        snapshotData.cash,
        snapshotData.invested,
        snapshotData.totalPnL,
        snapshotData.totalReturn,
        snapshotDate,
      ]
    );

    return result.rows[0];
  } catch (error) {
    logger.error('Error creating portfolio snapshot', { userId, error });
    throw error;
  }
}

/**
 * Get portfolio snapshots
 */
export async function getSnapshots(userId, limit = 365, offset = 0) {
  try {
    const countResult = await query(
      `SELECT COUNT(*) as total FROM portfolio_snapshots WHERE user_id = $1`,
      [userId]
    );

    const result = await query(
      `SELECT * FROM portfolio_snapshots
       WHERE user_id = $1
       ORDER BY snapshot_date DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    return {
      snapshots: result.rows,
      total: parseInt(countResult.rows[0].total),
      limit,
      offset,
    };
  } catch (error) {
    logger.error('Error getting portfolio snapshots', { userId, error });
    throw error;
  }
}

/**
 * Get latest snapshot
 */
export async function getLatestSnapshot(userId) {
  try {
    const result = await query(
      `SELECT * FROM portfolio_snapshots
       WHERE user_id = $1
       ORDER BY snapshot_date DESC
       LIMIT 1`,
      [userId]
    );

    return result.rows[0] || null;
  } catch (error) {
    logger.error('Error getting latest snapshot', { userId, error });
    throw error;
  }
}

/**
 * Get snapshots within date range
 */
export async function getSnapshotsByDateRange(userId, startDate, endDate) {
  try {
    const result = await query(
      `SELECT * FROM portfolio_snapshots
       WHERE user_id = $1 AND snapshot_date >= $2 AND snapshot_date <= $3
       ORDER BY snapshot_date DESC`,
      [userId, startDate, endDate]
    );

    return result.rows;
  } catch (error) {
    logger.error('Error getting snapshots by date range', { userId, error });
    throw error;
  }
}

/**
 * Calculate daily returns for analytics
 */
export async function calculateDailyReturns(userId, days = 252) {
  try {
    const result = await query(
      `SELECT
        snapshot_date,
        total_value,
        LAG(total_value) OVER (ORDER BY snapshot_date) as prev_value,
        ((total_value - LAG(total_value) OVER (ORDER BY snapshot_date)) /
         NULLIF(LAG(total_value) OVER (ORDER BY snapshot_date), 0)) as daily_return
       FROM portfolio_snapshots
       WHERE user_id = $1
       ORDER BY snapshot_date DESC
       LIMIT $2`,
      [userId, days]
    );

    return result.rows.filter((row) => row.daily_return !== null);
  } catch (error) {
    logger.error('Error calculating daily returns', { userId, error });
    throw error;
  }
}

export default {
  getPortfolioMetadata,
  initializePortfolio,
  updateHighWaterMark,
  createSnapshot,
  getSnapshots,
  getLatestSnapshot,
  getSnapshotsByDateRange,
  calculateDailyReturns,
};
