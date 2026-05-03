import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export const authMiddleware = (req, res, next) => {
  const correlationId = req.correlationId;
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    logger.warn('Missing authorization header', {
      correlationId,
      path: req.path,
      method: req.method,
    });
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Authorization header is required',
      correlationId,
    });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    logger.warn('Invalid authorization header format', {
      correlationId,
      path: req.path,
      method: req.method,
    });
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid authorization header format',
      correlationId,
    });
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    req.user = decoded;
    logger.debug('Token verified successfully', {
      correlationId,
      userId: decoded.userId,
    });
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      logger.warn('Token expired', {
        correlationId,
        userId: error.decoded?.userId,
      });
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Token has expired',
        correlationId,
      });
    }

    if (error.name === 'JsonWebTokenError') {
      logger.warn('Invalid token', {
        correlationId,
        error: error.message,
      });
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid token',
        correlationId,
      });
    }

    logger.error('Token verification error', {
      correlationId,
      error: error.message,
    });
    return res.status(500).json({
      error: 'Internal Server Error',
      correlationId,
    });
  }
};

export const optionalAuth = (req, res, next) => {
  const correlationId = req.correlationId;
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    req.user = null;
    return next();
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    req.user = null;
    return next();
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    req.user = decoded;
    logger.debug('Optional token verified successfully', {
      correlationId,
      userId: decoded.userId,
    });
  } catch (error) {
    logger.debug('Optional token verification failed, continuing without auth', {
      correlationId,
      error: error.message,
    });
    req.user = null;
  }

  next();
};

export default authMiddleware;
