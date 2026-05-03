import * as portfolioService from '../services/portfolioService.js';
import * as riskService from '../services/riskService.js';
import * as analyticsService from '../services/analyticsService.js';
import logger from '../utils/logger.js';

/**
 * GET / - Get current portfolio holdings and summary
 */
export async function getCurrentPortfolio(req, res) {
  try {
    const { userId } = req.params;

    logger.info('Getting current portfolio', { userId });

    const portfolio = await portfolioService.getPortfolioSummary(userId);

    res.json({
      success: true,
      data: portfolio,
    });
  } catch (error) {
    logger.error('Error getting current portfolio', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /pnl - Get PnL breakdown by period
 */
export async function getPnLBreakdown(req, res) {
  try {
    const { userId } = req.params;
    const { period = 'daily' } = req.query;

    logger.info('Getting PnL breakdown', { userId, period });

    const breakdown = await portfolioService.getPnLBreakdown(userId, period);

    res.json({
      success: true,
      data: {
        period,
        breakdown,
      },
    });
  } catch (error) {
    logger.error('Error getting PnL breakdown', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /risk - Get comprehensive risk metrics
 */
export async function getRiskMetrics(req, res) {
  try {
    const { userId } = req.params;
    const { marketReturns = [] } = req.body || {};

    logger.info('Getting risk metrics', { userId });

    const metrics = await riskService.getRiskMetrics(userId, marketReturns);

    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    logger.error('Error getting risk metrics', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /history - Get historical portfolio values
 */
export async function getPortfolioHistory(req, res) {
  try {
    const { userId } = req.params;
    const { limit = 365, offset = 0 } = req.query;

    logger.info('Getting portfolio history', { userId, limit, offset });

    const history = await portfolioService
      .getPortfolioModel()
      .getSnapshots(userId, parseInt(limit), parseInt(offset));

    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    logger.error('Error getting portfolio history', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /transactions - Get trade history with pagination
 */
export async function getTransactions(req, res) {
  try {
    const { userId } = req.params;
    const { limit = 100, offset = 0, symbol = null } = req.query;

    logger.info('Getting transactions', { userId, limit, offset, symbol });

    const transactionModel = await import('../models/transaction.js').then(m => m.default || m);

    let transactions;
    if (symbol) {
      transactions = await transactionModel.getTransactionsBySymbol(userId, symbol);
    } else {
      transactions = await transactionModel.getTransactionsByUserId(
        userId,
        parseInt(limit),
        parseInt(offset)
      );
    }

    res.json({
      success: true,
      data: transactions,
    });
  } catch (error) {
    logger.error('Error getting transactions', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /analytics - Get performance analytics
 */
export async function getAnalytics(req, res) {
  try {
    const { userId } = req.params;

    logger.info('Getting analytics', { userId });

    const analytics = await analyticsService.getPerformanceAnalytics(userId);

    res.json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    logger.error('Error getting analytics', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /concentration - Get concentration risk details
 */
export async function getConcentrationRisk(req, res) {
  try {
    const { userId } = req.params;

    logger.info('Getting concentration risk', { userId });

    const concentration = await riskService.calculateConcentrationRisk(userId);

    res.json({
      success: true,
      data: concentration,
    });
  } catch (error) {
    logger.error('Error getting concentration risk', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /sector - Get sector exposure
 */
export async function getSectorExposure(req, res) {
  try {
    const { userId } = req.params;
    const { sectorMap = {} } = req.body || {};

    logger.info('Getting sector exposure', { userId });

    const exposure = await riskService.calculateSectorExposure(userId, sectorMap);

    res.json({
      success: true,
      data: exposure,
    });
  } catch (error) {
    logger.error('Error getting sector exposure', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /drawdown - Get maximum drawdown
 */
export async function getMaxDrawdown(req, res) {
  try {
    const { userId } = req.params;
    const { days = 252 } = req.query;

    logger.info('Getting max drawdown', { userId, days });

    const drawdown = await riskService.calculateMaxDrawdown(userId, parseInt(days));

    res.json({
      success: true,
      data: drawdown,
    });
  } catch (error) {
    logger.error('Error getting max drawdown', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * POST /prices - Update holding prices
 */
export async function updatePrices(req, res) {
  try {
    const { userId } = req.params;
    const { priceMap } = req.body;

    if (!priceMap || typeof priceMap !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Invalid price map',
      });
    }

    logger.info('Updating prices', { userId, symbolCount: Object.keys(priceMap).length });

    const result = await portfolioService.updateHoldingPrices(userId, priceMap);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error('Error updating prices', { error });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

/**
 * GET /health - Health check
 */
export async function health(req, res) {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
}

export default {
  getCurrentPortfolio,
  getPnLBreakdown,
  getRiskMetrics,
  getPortfolioHistory,
  getTransactions,
  getAnalytics,
  getConcentrationRisk,
  getSectorExposure,
  getMaxDrawdown,
  updatePrices,
  health,
};
