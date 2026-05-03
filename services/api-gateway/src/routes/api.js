import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { generalLimiter, tradingLimiter } from '../middleware/rateLimiter.js';
import {
  validateMarketDataQuery,
  validateOrderRequest,
  validateBacktestRequest,
} from '../middleware/validator.js';
import {
  getMarketData,
  getHistoricalData,
  getMarketStats,
  executeTrade,
  simulateTrade,
  createOrder,
  getOrders,
  getOrderById,
  cancelOrder,
  getPortfolio,
  getPortfolioMetrics,
  getPortfolioHistory,
  createBacktest,
  getBacktests,
  getBacktestById,
  getBacktestResults,
} from '../controllers/proxyController.js';

const router = express.Router();

// Apply auth middleware to all routes
router.use(authMiddleware);
router.use(generalLimiter);

// Market Data Routes
router.get(
  '/market/data',
  validateMarketDataQuery,
  getMarketData
);

router.get(
  '/market/historical',
  validateMarketDataQuery,
  getHistoricalData
);

router.get(
  '/market/stats',
  validateMarketDataQuery,
  getMarketStats
);

// Trading Routes
router.post(
  '/trading/execute',
  tradingLimiter,
  executeTrade
);

router.post(
  '/trading/simulate',
  tradingLimiter,
  simulateTrade
);

// Order Management Routes
router.post(
  '/orders',
  tradingLimiter,
  validateOrderRequest,
  createOrder
);

router.get('/orders', getOrders);

router.get('/orders/:orderId', getOrderById);

router.delete(
  '/orders/:orderId',
  tradingLimiter,
  cancelOrder
);

// Portfolio Routes
router.get('/portfolio', getPortfolio);

router.get('/portfolio/metrics', getPortfolioMetrics);

router.get('/portfolio/history', getPortfolioHistory);

// Backtesting Routes
router.post(
  '/backtests',
  validateBacktestRequest,
  createBacktest
);

router.get('/backtests', getBacktests);

router.get('/backtests/:backtestId', getBacktestById);

router.get('/backtests/:backtestId/results', getBacktestResults);

export default router;
