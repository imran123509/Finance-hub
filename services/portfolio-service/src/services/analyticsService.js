import * as transactionModel from '../models/transaction.js';
import * as portfolioModel from '../models/portfolio.js';
import * as holdingModel from '../models/holding.js';
import logger from '../utils/logger.js';

/**
 * Calculate total return percentage
 */
export async function calculateTotalReturn(userId) {
  try {
    const metadata = await portfolioModel.getPortfolioMetadata(userId);
    const summary = await portfolioModel.getLatestSnapshot(userId);

    if (!metadata || !summary) {
      return 0;
    }

    const initialCash = parseFloat(metadata.initial_cash);
    const totalPnL = parseFloat(summary.total_pnl);

    if (initialCash === 0) return 0;

    return (totalPnL / initialCash) * 100;
  } catch (error) {
    logger.error('Error calculating total return', { userId, error });
    throw error;
  }
}

/**
 * Calculate annualized return
 */
export async function calculateAnnualizedReturn(userId, daysHeld = 252) {
  try {
    const totalReturn = await calculateTotalReturn(userId);
    const years = daysHeld / 365;

    if (years === 0) return 0;

    const annualizedReturn = Math.pow(1 + totalReturn / 100, 1 / years) - 1;

    return parseFloat((annualizedReturn * 100).toFixed(2));
  } catch (error) {
    logger.error('Error calculating annualized return', { userId, error });
    throw error;
  }
}

/**
 * Calculate Sharpe ratio (return per unit of risk)
 */
export async function calculateSharpeRatio(userId, riskFreeRate = 0.02) {
  try {
    const dailyReturns = await portfolioModel.calculateDailyReturns(userId, 252);

    if (dailyReturns.length < 20) {
      return {
        sharpeRatio: 0,
        sufficientData: false,
      };
    }

    const returns = dailyReturns.map((dr) => parseFloat(dr.daily_return) || 0);

    // Calculate mean return
    const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;

    // Calculate standard deviation
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length;
    const stdDev = Math.sqrt(variance);

    // Annualize
    const annualizedReturn = meanReturn * 252;
    const annualizedStdDev = stdDev * Math.sqrt(252);
    const dailyRiskFreeRate = riskFreeRate / 252;

    // Calculate Sharpe ratio
    const sharpeRatio = annualizedStdDev > 0
      ? (annualizedReturn - riskFreeRate) / annualizedStdDev
      : 0;

    return {
      sharpeRatio: parseFloat(sharpeRatio.toFixed(4)),
      annualizedReturn: parseFloat((annualizedReturn * 100).toFixed(2)),
      annualizedVolatility: parseFloat((annualizedStdDev * 100).toFixed(2)),
      dataPoints: returns.length,
      sufficientData: true,
    };
  } catch (error) {
    logger.error('Error calculating Sharpe ratio', { userId, error });
    throw error;
  }
}

/**
 * Calculate Sortino ratio (return per unit of downside risk)
 */
export async function calculateSortinoRatio(userId, riskFreeRate = 0.02) {
  try {
    const dailyReturns = await portfolioModel.calculateDailyReturns(userId, 252);

    if (dailyReturns.length < 20) {
      return {
        sortinoRatio: 0,
        sufficientData: false,
      };
    }

    const returns = dailyReturns.map((dr) => parseFloat(dr.daily_return) || 0);

    // Calculate mean return
    const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;

    // Calculate downside deviation (only negative returns)
    const downsideReturns = returns.filter((r) => r < 0);
    const downVariance = downsideReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / returns.length;
    const downStdDev = Math.sqrt(downVariance);

    // Annualize
    const annualizedReturn = meanReturn * 252;
    const annualizedDownStdDev = downStdDev * Math.sqrt(252);

    // Calculate Sortino ratio
    const sortinoRatio = annualizedDownStdDev > 0
      ? (annualizedReturn - riskFreeRate) / annualizedDownStdDev
      : 0;

    return {
      sortinoRatio: parseFloat(sortinoRatio.toFixed(4)),
      annualizedReturn: parseFloat((annualizedReturn * 100).toFixed(2)),
      downsideDeviation: parseFloat((annualizedDownStdDev * 100).toFixed(2)),
      dataPoints: returns.length,
      sufficientData: true,
    };
  } catch (error) {
    logger.error('Error calculating Sortino ratio', { userId, error });
    throw error;
  }
}

/**
 * Calculate win/loss ratio
 */
export async function calculateWinLossRatio(userId, days = 90) {
  try {
    const stats = await transactionModel.getTradeStatistics(userId, days);

    if (!stats || stats.total_trades === 0) {
      return {
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        winRate: 0,
        profitFactor: 0,
      };
    }

    const winRate = (stats.winning_trades / stats.total_trades) * 100;
    const totalWins = stats.avg_win ? stats.winning_trades * stats.avg_win : 0;
    const totalLosses = stats.avg_loss ? Math.abs(stats.losing_trades * stats.avg_loss) : 0;
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : 0;

    return {
      totalTrades: parseInt(stats.total_trades),
      winningTrades: parseInt(stats.winning_trades || 0),
      losingTrades: parseInt(stats.losing_trades || 0),
      winRate: parseFloat(winRate.toFixed(2)),
      avgWin: stats.avg_win ? parseFloat(stats.avg_win.toFixed(2)) : 0,
      avgLoss: stats.avg_loss ? parseFloat(stats.avg_loss.toFixed(2)) : 0,
      profitFactor: parseFloat(profitFactor.toFixed(2)),
      totalRealizedPnL: stats.total_realized_pnl
        ? parseFloat(stats.total_realized_pnl.toFixed(2))
        : 0,
    };
  } catch (error) {
    logger.error('Error calculating win/loss ratio', { userId, error });
    throw error;
  }
}

/**
 * Find best performing trades
 */
export async function getBestTrades(userId, limit = 10) {
  try {
    const { transactions } = await transactionModel.getTransactionsByUserId(userId, 10000);

    const closedTrades = transactions.filter((t) => t.realized_pnl !== null);
    const bestTrades = closedTrades
      .sort((a, b) => parseFloat(b.realized_pnl) - parseFloat(a.realized_pnl))
      .slice(0, limit)
      .map((t) => ({
        id: t.id,
        symbol: t.symbol,
        side: t.side,
        quantity: parseFloat(t.quantity),
        price: parseFloat(t.price),
        realizedPnL: parseFloat(t.realized_pnl),
        pnlPercentage: ((parseFloat(t.realized_pnl) / (parseFloat(t.quantity) * parseFloat(t.price))) *
          100).toFixed(2),
        date: t.created_at,
      }));

    return bestTrades;
  } catch (error) {
    logger.error('Error getting best trades', { userId, error });
    throw error;
  }
}

/**
 * Find worst performing trades
 */
export async function getWorstTrades(userId, limit = 10) {
  try {
    const { transactions } = await transactionModel.getTransactionsByUserId(userId, 10000);

    const closedTrades = transactions.filter((t) => t.realized_pnl !== null);
    const worstTrades = closedTrades
      .sort((a, b) => parseFloat(a.realized_pnl) - parseFloat(b.realized_pnl))
      .slice(0, limit)
      .map((t) => ({
        id: t.id,
        symbol: t.symbol,
        side: t.side,
        quantity: parseFloat(t.quantity),
        price: parseFloat(t.price),
        realizedPnL: parseFloat(t.realized_pnl),
        pnlPercentage: ((parseFloat(t.realized_pnl) / (parseFloat(t.quantity) * parseFloat(t.price))) *
          100).toFixed(2),
        date: t.created_at,
      }));

    return worstTrades;
  } catch (error) {
    logger.error('Error getting worst trades', { userId, error });
    throw error;
  }
}

/**
 * Get performance analytics summary
 */
export async function getPerformanceAnalytics(userId) {
  try {
    const totalReturn = await calculateTotalReturn(userId);
    const annualizedReturn = await calculateAnnualizedReturn(userId);
    const sharpe = await calculateSharpeRatio(userId);
    const sortino = await calculateSortinoRatio(userId);
    const winLoss = await calculateWinLossRatio(userId);
    const bestTrades = await getBestTrades(userId, 5);
    const worstTrades = getWorstTrades(userId, 5);

    return {
      returns: {
        totalReturn: parseFloat(totalReturn.toFixed(2)),
        annualizedReturn,
      },
      riskAdjustedMetrics: {
        sharpe,
        sortino,
      },
      tradeMetrics: winLoss,
      topTrades: {
        best: await bestTrades,
        worst: await worstTrades,
      },
      lastUpdated: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Error getting performance analytics', { userId, error });
    throw error;
  }
}

/**
 * Calculate portfolio turnover
 */
export async function calculateTurnover(userId, days = 252) {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const transactions = await transactionModel.getTransactionsByDateRange(userId, startDate, new Date());

    const buyVolume = transactions
      .filter((t) => t.side === 'BUY')
      .reduce((sum, t) => sum + parseFloat(t.quantity) * parseFloat(t.price), 0);

    const sellVolume = transactions
      .filter((t) => t.side === 'SELL')
      .reduce((sum, t) => sum + parseFloat(t.quantity) * parseFloat(t.price), 0);

    const avgPortfolioValue = await holdingModel.getTotalPortfolioValue(userId);

    if (avgPortfolioValue === 0) {
      return {
        turnover: 0,
        buyVolume: 0,
        sellVolume: 0,
      };
    }

    const turnover = (Math.min(buyVolume, sellVolume) / avgPortfolioValue) * 100;

    return {
      turnover: parseFloat(turnover.toFixed(2)),
      buyVolume: parseFloat(buyVolume.toFixed(2)),
      sellVolume: parseFloat(sellVolume.toFixed(2)),
      periodDays: days,
    };
  } catch (error) {
    logger.error('Error calculating turnover', { userId, error });
    throw error;
  }
}

export default {
  calculateTotalReturn,
  calculateAnnualizedReturn,
  calculateSharpeRatio,
  calculateSortinoRatio,
  calculateWinLossRatio,
  getBestTrades,
  getWorstTrades,
  getPerformanceAnalytics,
  calculateTurnover,
};
