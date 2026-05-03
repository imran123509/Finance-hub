import { ApiError } from './errorHandler.js';
import { logger } from '../utils/logger.js';

export const validateLoginRequest = (req, res, next) => {
  const correlationId = req.correlationId;
  const { email, password } = req.body;

  const errors = {};

  if (!email || typeof email !== 'string') {
    errors.email = 'Email is required and must be a string';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Invalid email format';
  }

  if (!password || typeof password !== 'string') {
    errors.password = 'Password is required and must be a string';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }

  if (Object.keys(errors).length > 0) {
    logger.warn('Login validation failed', {
      correlationId,
      errors,
    });
    return next(new ApiError(400, 'Validation failed', errors));
  }

  next();
};

export const validateRegisterRequest = (req, res, next) => {
  const correlationId = req.correlationId;
  const { email, password, firstName, lastName } = req.body;

  const errors = {};

  if (!email || typeof email !== 'string') {
    errors.email = 'Email is required and must be a string';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Invalid email format';
  }

  if (!password || typeof password !== 'string') {
    errors.password = 'Password is required and must be a string';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  }

  if (!firstName || typeof firstName !== 'string' || firstName.trim().length === 0) {
    errors.firstName = 'First name is required';
  }

  if (!lastName || typeof lastName !== 'string' || lastName.trim().length === 0) {
    errors.lastName = 'Last name is required';
  }

  if (Object.keys(errors).length > 0) {
    logger.warn('Registration validation failed', {
      correlationId,
      errors,
    });
    return next(new ApiError(400, 'Validation failed', errors));
  }

  next();
};

export const validateRefreshTokenRequest = (req, res, next) => {
  const correlationId = req.correlationId;
  const { refreshToken } = req.body;

  if (!refreshToken || typeof refreshToken !== 'string') {
    logger.warn('Refresh token validation failed', {
      correlationId,
    });
    return next(new ApiError(400, 'Refresh token is required'));
  }

  next();
};

export const validateMarketDataQuery = (req, res, next) => {
  const correlationId = req.correlationId;
  const { symbol } = req.query;

  const errors = {};

  if (!symbol || typeof symbol !== 'string') {
    errors.symbol = 'Symbol is required and must be a string';
  } else if (!/^[A-Z0-9]{1,10}$/.test(symbol)) {
    errors.symbol = 'Invalid symbol format';
  }

  if (Object.keys(errors).length > 0) {
    logger.warn('Market data validation failed', {
      correlationId,
      errors,
    });
    return next(new ApiError(400, 'Validation failed', errors));
  }

  next();
};

export const validateOrderRequest = (req, res, next) => {
  const correlationId = req.correlationId;
  const { symbol, quantity, orderType, price } = req.body;

  const errors = {};

  if (!symbol || typeof symbol !== 'string') {
    errors.symbol = 'Symbol is required and must be a string';
  } else if (!/^[A-Z0-9]{1,10}$/.test(symbol)) {
    errors.symbol = 'Invalid symbol format';
  }

  if (!quantity || !Number.isInteger(quantity) || quantity <= 0) {
    errors.quantity = 'Quantity is required and must be a positive integer';
  }

  if (!orderType || !['BUY', 'SELL'].includes(orderType)) {
    errors.orderType = 'Order type must be BUY or SELL';
  }

  if (orderType === 'LIMIT' && (!price || typeof price !== 'number' || price <= 0)) {
    errors.price = 'Price is required for limit orders and must be positive';
  }

  if (Object.keys(errors).length > 0) {
    logger.warn('Order validation failed', {
      correlationId,
      errors,
    });
    return next(new ApiError(400, 'Validation failed', errors));
  }

  next();
};

export const validateBacktestRequest = (req, res, next) => {
  const correlationId = req.correlationId;
  const { strategy, startDate, endDate } = req.body;

  const errors = {};

  if (!strategy || typeof strategy !== 'string') {
    errors.strategy = 'Strategy is required and must be a string';
  }

  if (!startDate || isNaN(Date.parse(startDate))) {
    errors.startDate = 'Start date is required and must be valid ISO 8601 date';
  }

  if (!endDate || isNaN(Date.parse(endDate))) {
    errors.endDate = 'End date is required and must be valid ISO 8601 date';
  }

  if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
    errors.dateRange = 'Start date must be before end date';
  }

  if (Object.keys(errors).length > 0) {
    logger.warn('Backtest validation failed', {
      correlationId,
      errors,
    });
    return next(new ApiError(400, 'Validation failed', errors));
  }

  next();
};

export default {
  validateLoginRequest,
  validateRegisterRequest,
  validateRefreshTokenRequest,
  validateMarketDataQuery,
  validateOrderRequest,
  validateBacktestRequest,
};
