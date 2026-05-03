import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redisClient } from '../utils/redis.js';
import { config } from '../config/index.js';

export const generalLimiter = rateLimit({
  store: new RedisStore({
    client: redisClient,
    prefix: 'rate-limit:general:',
  }),
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: {
    error: 'Too many requests',
    message: 'You have exceeded the rate limit. Please try again later.',
  },
  statusCode: 429,
  skip: !config.features.enableRateLimiting,
  keyGenerator: (req) => {
    return req.user?.userId || req.ip;
  },
});

export const tradingLimiter = rateLimit({
  store: new RedisStore({
    client: redisClient,
    prefix: 'rate-limit:trading:',
  }),
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxTradingRequests,
  message: {
    error: 'Too many requests',
    message: 'You have exceeded the trading rate limit. Please try again later.',
  },
  statusCode: 429,
  skip: !config.features.enableRateLimiting,
  keyGenerator: (req) => {
    return req.user?.userId || req.ip;
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts
  message: {
    error: 'Too many login attempts',
    message: 'Please try again after 15 minutes.',
  },
  statusCode: 429,
  skip: !config.features.enableRateLimiting,
  keyGenerator: (req) => {
    return req.body?.email || req.ip;
  },
});

export default {
  generalLimiter,
  tradingLimiter,
  authLimiter,
};
