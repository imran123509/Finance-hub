import { createClient } from 'redis';
import config from '../config/index.js';
import logger from './logger.js';

let redisClient = null;

/**
 * Initialize Redis client
 */
export async function initializeRedis() {
  try {
    redisClient = createClient({
      socket: {
        host: config.REDIS.host,
        port: config.REDIS.port,
      },
      password: config.REDIS.password,
      db: config.REDIS.db,
    });

    redisClient.on('error', (err) => {
      logger.error('Redis client error', err);
    });

    redisClient.on('connect', () => {
      logger.info('Redis client connected');
    });

    redisClient.on('ready', () => {
      logger.info('Redis client ready');
    });

    await redisClient.connect();
    logger.info('Redis initialized successfully');
    return redisClient;
  } catch (error) {
    logger.error('Failed to initialize Redis', error);
    throw error;
  }
}

/**
 * Get Redis client
 */
export function getRedisClient() {
  if (!redisClient) {
    throw new Error('Redis client not initialized');
  }
  return redisClient;
}

/**
 * Cache order state
 */
export async function cacheOrderState(orderId, orderData, ttlSeconds = 3600) {
  try {
    const key = `order:${orderId}`;
    await redisClient.setEx(key, ttlSeconds, JSON.stringify(orderData));
    logger.debug(`Order cached: ${orderId}`);
  } catch (error) {
    logger.error(`Failed to cache order ${orderId}`, error);
    throw error;
  }
}

/**
 * Get cached order state
 */
export async function getCachedOrderState(orderId) {
  try {
    const key = `order:${orderId}`;
    const data = await redisClient.get(key);
    if (data) {
      return JSON.parse(data);
    }
    return null;
  } catch (error) {
    logger.error(`Failed to get cached order ${orderId}`, error);
    throw error;
  }
}

/**
 * Delete cached order state
 */
export async function deleteCachedOrderState(orderId) {
  try {
    const key = `order:${orderId}`;
    await redisClient.del(key);
    logger.debug(`Order cache deleted: ${orderId}`);
  } catch (error) {
    logger.error(`Failed to delete cached order ${orderId}`, error);
  }
}

/**
 * Cache user active orders list
 */
export async function cacheUserActiveOrders(userId, orderIds, ttlSeconds = 600) {
  try {
    const key = `user:${userId}:active_orders`;
    await redisClient.setEx(key, ttlSeconds, JSON.stringify(orderIds));
    logger.debug(`User active orders cached: ${userId}`);
  } catch (error) {
    logger.error(`Failed to cache user active orders for ${userId}`, error);
  }
}

/**
 * Get cached user active orders
 */
export async function getCachedUserActiveOrders(userId) {
  try {
    const key = `user:${userId}:active_orders`;
    const data = await redisClient.get(key);
    if (data) {
      return JSON.parse(data);
    }
    return null;
  } catch (error) {
    logger.error(`Failed to get cached user active orders for ${userId}`, error);
  }
}

/**
 * Increment order fill counter (for rate limiting)
 */
export async function incrementOrderFillCounter(key, ttlSeconds = 86400) {
  try {
    const counter = await redisClient.incr(`counter:${key}`);
    if (counter === 1) {
      await redisClient.expire(`counter:${key}`, ttlSeconds);
    }
    return counter;
  } catch (error) {
    logger.error(`Failed to increment counter ${key}`, error);
  }
}

/**
 * Publish order event to Redis
 */
export async function publishOrderEvent(channel, event) {
  try {
    await redisClient.publish(channel, JSON.stringify(event));
    logger.debug(`Event published to channel ${channel}`);
  } catch (error) {
    logger.error(`Failed to publish event to ${channel}`, error);
  }
}

/**
 * Subscribe to order events
 */
export async function subscribeToOrderEvents(channel, callback) {
  try {
    const subscriber = redisClient.duplicate();
    await subscriber.connect();

    subscriber.subscribe(channel, (message) => {
      try {
        const event = JSON.parse(message);
        callback(event);
      } catch (error) {
        logger.error(`Failed to process event from ${channel}`, error);
      }
    });

    logger.info(`Subscribed to channel: ${channel}`);
    return subscriber;
  } catch (error) {
    logger.error(`Failed to subscribe to ${channel}`, error);
    throw error;
  }
}

/**
 * Disconnect Redis client
 */
export async function disconnectRedis() {
  if (redisClient) {
    await redisClient.quit();
    logger.info('Redis client disconnected');
  }
}
