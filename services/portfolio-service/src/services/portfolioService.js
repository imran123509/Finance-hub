import * as holdingModel from '../models/holding.js';
import * as transactionModel from '../models/transaction.js';
import * as portfolioModel from '../models/portfolio.js';
import { query } from '../config/database.js';
import logger from '../utils/logger.js';
import { publishPortfolioUpdate } from '../utils/kafka.js';
import { cachePortfolioData } from '../utils/redis.js';

/**
 * Process a trade fill event from Kafka
 */
export async function processTradeFill(tradeEvent) {
  try {
    const {
      userId,
      symbol,
      side,
      quantity,
      price,
      fees = 0,
      strategyId,
      timestamp,
    } = tradeEvent;

    logger.info('Processing trade fill', { userId, symbol, side, quantity, price });

    // Create transaction record
    const transaction = await transactionModel.createTransaction(userId, {
      symbol,
      side,
      quantity,
      price,
      fees,
      strategyId,
    });

    // Update holdings based on side
    let updatedHolding;
    const currentHolding = await holdingModel.getHolding(userId, symbol);

    if (side === 'BUY') {
      updatedHolding = await processBuyTrade(userId, symbol, quantity, price, fees, currentHolding);
    } else if (side === 'SELL') {
      updatedHolding = await processSellTrade(
        userId,
        symbol,
        quantity,
        price,
        fees,
        currentHolding,
        transaction.id
      );
    }

    // Publish portfolio update
    await publishPortfolioUpdate({
      userId,
      eventType: 'trade_executed',
      symbol,
      side,
      quantity,
      price,
      timestamp: new Date().toISOString(),
    });

    logger.info('Trade fill processed successfully', { transactionId: transaction.id });

    return {
      transaction,
      holding: updatedHolding,
    };
  } catch (error) {
    logger.error('Error processing trade fill', { error });
    throw error;
  }
}

/**
 * Process a BUY trade
 */
async function processBuyTrade(userId, symbol, quantity, price, fees, currentHolding) {
  try {
    if (!currentHolding) {
      // New position
      return await holdingModel.upsertHolding(userId, symbol, {
        quantity: parseFloat(quantity),
        avgCost: parseFloat(price),
        currentPrice: parseFloat(price),
        unrealizedPnl: 0,
      });
    }

    // Add to existing position - update average cost
    const currentQty = parseFloat(currentHolding.quantity);
    const currentAvgCost = parseFloat(currentHolding.avg_cost);
    const newQty = currentQty + parseFloat(quantity);

    const newAvgCost =
      (currentQty * currentAvgCost + parseFloat(quantity) * parseFloat(price)) / newQty;

    const unrealizedPnl = newQty * (parseFloat(price) - newAvgCost);

    return await holdingModel.updateHolding(userId, symbol, {
      quantity: newQty,
      avg_cost: newAvgCost,
      current_price: parseFloat(price),
      unrealized_pnl: unrealizedPnl,
    });
  } catch (error) {
    logger.error('Error processing buy trade', { userId, symbol, error });
    throw error;
  }
}

/**
 * Process a SELL trade
 */
async function processSellTrade(
  userId,
  symbol,
  quantity,
  price,
  fees,
  currentHolding,
  transactionId
) {
  try {
    if (!currentHolding) {
      throw new Error(`No holding found for symbol ${symbol} to sell`);
    }

    const currentQty = parseFloat(currentHolding.quantity);
    const currentAvgCost = parseFloat(currentHolding.avg_cost);
    const sellQty = parseFloat(quantity);

    // Calculate realized PnL
    const realizedPnL = sellQty * (parseFloat(price) - currentAvgCost) - fees;

    // Update transaction with realized PnL
    await transactionModel.updateRealizedPnL(transactionId, realizedPnL);

    const newQty = currentQty - sellQty;

    if (newQty === 0) {
      // Position closed
      await holdingModel.deleteHolding(userId, symbol);
      return null;
    }

    if (newQty < 0) {
      throw new Error(`Cannot sell more shares than held (${currentQty} held, ${sellQty} sell)`);
    }

    // Reduce position
    const unrealizedPnl = newQty * (parseFloat(price) - currentAvgCost);

    return await holdingModel.updateHolding(userId, symbol, {
      quantity: newQty,
      avg_cost: currentAvgCost,
      current_price: parseFloat(price),
      unrealized_pnl: unrealizedPnl,
    });
  } catch (error) {
    logger.error('Error processing sell trade', { userId, symbol, error });
    throw error;
  }
}

/**
 * Update prices for all holdings (called by price feed service)
 */
export async function updateHoldingPrices(userId, priceMap) {
  try {
    const holdings = await holdingModel.updatePricesBatch(userId, priceMap);

    // Calculate portfolio metrics
    const totalValue = await calculatePortfolioValue(userId);
    const unrealizedPnL = await holdingModel.getTotalUnrealizedPnl(userId);

    // Update high water mark
    const metadata = await portfolioModel.getPortfolioMetadata(userId);
    if (metadata && totalValue > parseFloat(metadata.high_water_mark)) {
      await portfolioModel.updateHighWaterMark(userId, totalValue);
    }

    // Cache updated data
    await cachePortfolioData(userId, {
      holdings,
      totalValue,
      unrealizedPnL,
      updatedAt: new Date().toISOString(),
    });

    return {
      holdings,
      totalValue,
      unrealizedPnL,
    };
  } catch (error) {
    logger.error('Error updating holding prices', { userId, error });
    throw error;
  }
}

/**
 * Calculate real-time portfolio value
 */
export async function calculatePortfolioValue(userId) {
  return await holdingModel.getTotalPortfolioValue(userId);
}

/**
 * Calculate total PnL (realized + unrealized)
 */
export async function calculateTotalPnL(userId) {
  try {
    const unrealizedPnL = await holdingModel.getTotalUnrealizedPnl(userId);
    const realizedPnL = await transactionModel.getTotalRealizedPnL(userId);
    const fees = await transactionModel.getTotalFees(userId);

    const totalPnL = unrealizedPnL + realizedPnL - fees;

    return {
      unrealizedPnL,
      realizedPnL,
      fees,
      totalPnL,
    };
  } catch (error) {
    logger.error('Error calculating total PnL', { userId, error });
    throw error;
  }
}

/**
 * Get comprehensive portfolio summary
 */
export async function getPortfolioSummary(userId) {
  try {
    const holdings = await holdingModel.getHoldingsByUserId(userId);
    const totalValue = await calculatePortfolioValue(userId);
    const { totalPnL, unrealizedPnL, realizedPnL } = await calculateTotalPnL(userId);
    const metadata = await portfolioModel.getPortfolioMetadata(userId);

    const initialCash = metadata ? parseFloat(metadata.initial_cash) : 0;
    const highWaterMark = metadata ? parseFloat(metadata.high_water_mark) : totalValue;

    const totalReturn = initialCash > 0 ? (totalPnL / initialCash) * 100 : 0;
    const maxDrawdown = calculateMaxDrawdown(initialCash, highWaterMark, totalValue);

    return {
      holdings,
      metrics: {
        totalValue,
        totalPnL,
        unrealizedPnL,
        realizedPnL,
        totalReturn: parseFloat(totalReturn.toFixed(4)),
        highWaterMark,
        maxDrawdown,
        holdingCount: holdings.length,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Error getting portfolio summary', { userId, error });
    throw error;
  }
}

/**
 * Calculate maximum drawdown
 */
function calculateMaxDrawdown(initialCash, highWaterMark, currentValue) {
  if (highWaterMark === 0) return 0;
  return ((currentValue - highWaterMark) / highWaterMark) * 100;
}

/**
 * Create daily portfolio snapshot
 */
export async function createDailySnapshot(userId) {
  try {
    const summary = await getPortfolioSummary(userId);
    const { totalValue, totalPnL, totalReturn } = summary.metrics;
    const metadata = await portfolioModel.getPortfolioMetadata(userId);
    const cash = metadata ? parseFloat(metadata.initial_cash) : 0;

    const snapshot = await portfolioModel.createSnapshot(userId, {
      totalValue,
      cash,
      invested: totalValue - cash,
      totalPnL,
      totalReturn: totalReturn / 100,
    });

    logger.info('Created daily portfolio snapshot', { userId });
    return snapshot;
  } catch (error) {
    logger.error('Error creating daily snapshot', { userId, error });
    throw error;
  }
}

/**
 * Get PnL breakdown by period
 */
export async function getPnLBreakdown(userId, period = 'daily') {
  try {
    let query_text;
    let params = [userId];

    switch (period) {
      case 'daily':
        query_text = `
          SELECT DATE(created_at) as period,
                 SUM(realized_pnl) as realized_pnl
          FROM transactions
          WHERE user_id = $1 AND realized_pnl IS NOT NULL
          GROUP BY DATE(created_at)
          ORDER BY DATE(created_at) DESC
          LIMIT 30
        `;
        break;
      case 'weekly':
        query_text = `
          SELECT DATE_TRUNC('week', created_at) as period,
                 SUM(realized_pnl) as realized_pnl
          FROM transactions
          WHERE user_id = $1 AND realized_pnl IS NOT NULL
          GROUP BY DATE_TRUNC('week', created_at)
          ORDER BY DATE_TRUNC('week', created_at) DESC
          LIMIT 52
        `;
        break;
      case 'monthly':
        query_text = `
          SELECT DATE_TRUNC('month', created_at) as period,
                 SUM(realized_pnl) as realized_pnl
          FROM transactions
          WHERE user_id = $1 AND realized_pnl IS NOT NULL
          GROUP BY DATE_TRUNC('month', created_at)
          ORDER BY DATE_TRUNC('month', created_at) DESC
          LIMIT 12
        `;
        break;
      default:
        throw new Error('Invalid period');
    }

    const result = await query(query_text, params);
    return result.rows;
  } catch (error) {
    logger.error('Error getting PnL breakdown', { userId, period, error });
    throw error;
  }
}

export default {
  processTradeFill,
  updateHoldingPrices,
  calculatePortfolioValue,
  calculateTotalPnL,
  getPortfolioSummary,
  createDailySnapshot,
  getPnLBreakdown,
};
