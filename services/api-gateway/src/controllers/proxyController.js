import axios from 'axios';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { asyncHandler, ApiError } from '../middleware/errorHandler.js';

const axiosInstance = axios.create();

const proxyRequest = async (service, method, path, data = null, headers = {}) => {
  const url = `${service.url}${path}`;
  const correlationId = headers['x-correlation-id'];

  try {
    const response = await axiosInstance({
      method,
      url,
      data,
      timeout: service.timeout,
      headers: {
        ...headers,
        'x-correlation-id': correlationId,
      },
    });

    logger.debug('Proxy request successful', {
      correlationId,
      service: service.url,
      method,
      path,
      statusCode: response.status,
    });

    return response.data;
  } catch (error) {
    logger.error('Proxy request failed', {
      correlationId,
      service: service.url,
      method,
      path,
      statusCode: error.response?.status,
      error: error.message,
    });

    if (error.response) {
      throw new ApiError(
        error.response.status || 502,
        error.response.data?.message || 'Service error',
        error.response.data?.details
      );
    }

    if (error.code === 'ECONNREFUSED') {
      throw new ApiError(503, 'Service unavailable');
    }

    if (error.code === 'ENOTFOUND') {
      throw new ApiError(503, 'Service not found');
    }

    throw new ApiError(502, 'Bad gateway', { originalError: error.message });
  }
};

// Market Data Endpoints
export const getMarketData = asyncHandler(async (req, res) => {
  const { symbol } = req.query;
  const correlationId = req.correlationId;

  const data = await proxyRequest(
    config.services.marketData,
    'GET',
    `/api/v1/market/${symbol}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const getHistoricalData = asyncHandler(async (req, res) => {
  const { symbol, startDate, endDate, interval } = req.query;
  const correlationId = req.correlationId;

  const data = await proxyRequest(
    config.services.marketData,
    'GET',
    `/api/v1/market/${symbol}/historical?startDate=${startDate}&endDate=${endDate}&interval=${interval}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const getMarketStats = asyncHandler(async (req, res) => {
  const { symbol } = req.query;
  const correlationId = req.correlationId;

  const data = await proxyRequest(
    config.services.marketData,
    'GET',
    `/api/v1/market/${symbol}/stats`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

// Trading Engine Endpoints
export const executeTrade = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.tradingEngine,
    'POST',
    '/api/v1/trades/execute',
    { ...req.body, userId },
    {
      'x-correlation-id': correlationId,
      authorization: req.headers.authorization,
    }
  );

  res.status(201).json(data);
});

export const simulateTrade = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.tradingEngine,
    'POST',
    '/api/v1/trades/simulate',
    { ...req.body, userId },
    {
      'x-correlation-id': correlationId,
      authorization: req.headers.authorization,
    }
  );

  res.status(201).json(data);
});

// Order Management Endpoints
export const createOrder = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.orderManagement,
    'POST',
    '/api/v1/orders',
    { ...req.body, userId },
    {
      'x-correlation-id': correlationId,
      authorization: req.headers.authorization,
    }
  );

  res.status(201).json(data);
});

export const getOrders = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;
  const { status, limit, offset } = req.query;

  const data = await proxyRequest(
    config.services.orderManagement,
    'GET',
    `/api/v1/orders?userId=${userId}&status=${status || ''}&limit=${limit || 10}&offset=${offset || 0}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const getOrderById = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.orderManagement,
    'GET',
    `/api/v1/orders/${orderId}?userId=${userId}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.orderManagement,
    'DELETE',
    `/api/v1/orders/${orderId}?userId=${userId}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

// Portfolio Endpoints
export const getPortfolio = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.portfolio,
    'GET',
    `/api/v1/portfolio?userId=${userId}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const getPortfolioMetrics = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.portfolio,
    'GET',
    `/api/v1/portfolio/metrics?userId=${userId}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const getPortfolioHistory = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.portfolio,
    'GET',
    `/api/v1/portfolio/history?userId=${userId}&startDate=${startDate}&endDate=${endDate}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

// Backtesting Endpoints
export const createBacktest = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.backtesting,
    'POST',
    '/api/v1/backtests',
    { ...req.body, userId },
    {
      'x-correlation-id': correlationId,
      authorization: req.headers.authorization,
    }
  );

  res.status(201).json(data);
});

export const getBacktests = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user.userId;
  const { limit, offset } = req.query;

  const data = await proxyRequest(
    config.services.backtesting,
    'GET',
    `/api/v1/backtests?userId=${userId}&limit=${limit || 10}&offset=${offset || 0}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const getBacktestById = asyncHandler(async (req, res) => {
  const { backtestId } = req.params;
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.backtesting,
    'GET',
    `/api/v1/backtests/${backtestId}?userId=${userId}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export const getBacktestResults = asyncHandler(async (req, res) => {
  const { backtestId } = req.params;
  const correlationId = req.correlationId;
  const userId = req.user.userId;

  const data = await proxyRequest(
    config.services.backtesting,
    'GET',
    `/api/v1/backtests/${backtestId}/results?userId=${userId}`,
    null,
    { 'x-correlation-id': correlationId, authorization: req.headers.authorization }
  );

  res.json(data);
});

export default {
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
};
