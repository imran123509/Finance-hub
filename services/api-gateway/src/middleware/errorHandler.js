import { logger } from '../utils/logger.js';

export class ApiError extends Error {
  constructor(statusCode, message, details = {}) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'ApiError';
  }
}

export const errorHandler = (err, req, res, next) => {
  const correlationId = req.correlationId;

  // Default error properties
  let statusCode = 500;
  let message = 'Internal Server Error';
  let details = {};

  // Handle custom API errors
  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token has expired';
  }

  // Handle validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = err.details || {};
  }

  // Handle database errors
  if (err.code === 'ECONNREFUSED') {
    statusCode = 503;
    message = 'Service Unavailable';
    details = { service: 'database' };
  }

  // Log the error
  const logLevel = statusCode >= 500 ? 'error' : 'warn';
  const logData = {
    correlationId,
    statusCode,
    message,
    method: req.method,
    path: req.path,
    userId: req.user?.userId,
    ip: req.ip,
    details,
  };

  if (statusCode >= 500) {
    logData.errorStack = err.stack;
  }

  logger[logLevel]('Request error', logData);

  // Send error response
  res.status(statusCode).json({
    error: {
      code: statusCode,
      message,
      details,
    },
    correlationId,
    timestamp: new Date().toISOString(),
  });
};

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default errorHandler;
