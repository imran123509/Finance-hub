import express from 'express';
import * as portfolioController from '../controllers/portfolioController.js';

const router = express.Router();

/**
 * Portfolio routes
 * All routes require userId in path parameter
 */

// Current portfolio summary
router.get('/:userId', portfolioController.getCurrentPortfolio);

// PnL breakdown by period
router.get('/:userId/pnl', portfolioController.getPnLBreakdown);

// Risk metrics
router.get('/:userId/risk', portfolioController.getRiskMetrics);

// Portfolio history/snapshots
router.get('/:userId/history', portfolioController.getPortfolioHistory);

// Transaction/trade history
router.get('/:userId/transactions', portfolioController.getTransactions);

// Performance analytics
router.get('/:userId/analytics', portfolioController.getAnalytics);

// Concentration risk details
router.get('/:userId/concentration', portfolioController.getConcentrationRisk);

// Sector exposure
router.get('/:userId/sector', portfolioController.getSectorExposure);

// Maximum drawdown
router.get('/:userId/drawdown', portfolioController.getMaxDrawdown);

// Update holding prices
router.post('/:userId/prices', portfolioController.updatePrices);

// Health check
router.get('/health', portfolioController.health);

export default router;
