import { createClient } from 'redis';
import config from '../config/index.js';
import logger from './logger.js';

let redis;

/**
 * Initialize Redis connection
 */
export async function initializeRedis() {
  try {
    redis = createClient({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
      socket: {
        reconnectStrategy: (retries) => Math.min(retries * 50, 500),
      },
    });

    redis.on('error', (err) => {
      logger.error('Redis client error', err);
    });

    redis.on('connect', () => {
      logger.info('Redis connected');
    });

    redis.on('ready', () => {
      logger.info('Redis ready');
    });

    redis.on('reconnecting', () => {
      logger.info('Redis reconnecting');
    });

    await redis.connect();

    logger.info('Redis connection established');
  } catch (error) {
    logger.error('Failed to connect to Redis', error);
    throw error;
  }
}

/**
 * Get Redis client
 */
export function getRedis() {
  if (!redis) {
    throw new Error('Redis not initialized');
  }
  return redis;
}

/**
 * Cache portfolio data
 */
export async function cachePortfolioData(userId, data, ttl = 300) {
  try {
    const key = `portfolio:${userId}`;
    await redis.setEx(key, ttl, JSON.stringify(data));
    logger.debug('Cached portfolio data', { userId });
  } catch (error) {
    logger.error('Failed to cache portfolio data', { userId, error });
  }
}

/**
 * Get cached portfolio data
 */
export async function getCachedPortfolioData(userId) {
  try {
    const key = `portfolio:${userId}`;
    const data = await redis.get(key);
    if (data) {
      logger.debug('Retrieved cached portfolio data', { userId });
      return JSON.parse(data);
    }
    return null;
  } catch (error) {
    logger.error('Failed to get cached portfolio data', { userId, error });
    return null;
  }
}

/**
 * Cache risk metrics
 */
export async function cacheRiskMetrics(userId, metrics, ttl = 300) {
  try {
    const key = `risk:${userId}`;
    await redis.setEx(key, ttl, JSON.stringify(metrics));
    logger.debug('Cached risk metrics', { userId });
  } catch (error) {
    logger.error('Failed to cache risk metrics', { userId, error });
  }
}

/**
 * Get cached risk metrics
 */
export async function getCachedRiskMetrics(userId) {
  try {
    const key = `risk:${userId}`;
    const data = await redis.get(key);
    if (data) {
      logger.debug('Retrieved cached risk metrics', { userId });
      return JSON.parse(data);
    }
    return null;
  } catch (error) {
    logger.error('Failed to get cached risk metrics', { userId, error });
    return null;
  }
}

/**
 * Publish event to Redis pub/sub
 */
export async function publishEvent(channel, message) {
  try {
    await redis.publish(channel, JSON.stringify(message));
    logger.debug('Published event', { channel });
  } catch (error) {
    logger.error('Failed to publish event', { channel, error });
  }
}

/**
 * Subscribe to channel
 */
export async function subscribeToChannel(channel, callback) {
  try {
    const pubSubClient = redis.duplicate();
    await pubSubClient.connect();

    await pubSubClient.subscribe(channel, (message) => {
      try {
        const data = JSON.parse(message);
        callback(data);
      } catch (error) {
        logger.error('Failed to parse channel message', { channel, error });
      }
    });

    logger.info('Subscribed to channel', { channel });
    return pubSubClient;
  } catch (error) {
    logger.error('Failed to subscribe to channel', { channel, error });
    throw error;
  }
}

/**
 * Invalidate portfolio cache
 */
export async function invalidatePortfolioCache(userId) {
  try {
    const key = `portfolio:${userId}`;
    await redis.del(key);
    logger.debug('Invalidated portfolio cache', { userId });
  } catch (error) {
    logger.error('Failed to invalidate portfolio cache', { userId, error });
  }
}

/**
 * Invalidate risk metrics cache
 */
export async function invalidateRiskCache(userId) {
  try {
    const key = `risk:${userId}`;
    await redis.del(key);
    logger.debug('Invalidated risk cache', { userId });
  } catch (error) {
    logger.error('Failed to invalidate risk cache', { userId, error });
  }
}

/**
 * Disconnect Redis
 */
export async function disconnectRedis() {
  try {
    if (redis) {
      await redis.disconnect();
      logger.info('Redis disconnected');
    }
  } catch (error) {
    logger.error('Error disconnecting Redis', error);
  }
}

export default {
  initializeRedis,
  getRedis,
  cachePortfolioData,
  getCachedPortfolioData,
  cacheRiskMetrics,
  getCachedRiskMetrics,
  publishEvent,
  subscribeToChannel,
  invalidatePortfolioCache,
  invalidateRiskCache,
  disconnectRedis,
};
