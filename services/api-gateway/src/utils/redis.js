import { createClient } from 'redis';
import { config } from '../config/index.js';
import { logger } from './logger.js';

let redisClient = null;
let pubSubClient = null;

export const initializeRedis = async () => {
  try {
    redisClient = createClient({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            logger.error('Redis reconnection limit exceeded', { retries });
            return new Error('Redis connection limit exceeded');
          }
          return retries * 100;
        },
      },
    });

    redisClient.on('error', (err) => {
      logger.error('Redis client error', {
        service: 'redis',
        error: err.message,
      });
    });

    redisClient.on('connect', () => {
      logger.info('Redis client connected', { service: 'redis' });
    });

    redisClient.on('ready', () => {
      logger.info('Redis client ready', { service: 'redis' });
    });

    redisClient.on('reconnecting', () => {
      logger.warn('Redis client reconnecting', { service: 'redis' });
    });

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    logger.error('Failed to initialize Redis', {
      service: 'redis',
      error: error.message,
    });
    throw error;
  }
};

export const initializePubSub = async () => {
  try {
    pubSubClient = createClient({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
    });

    pubSubClient.on('error', (err) => {
      logger.error('Redis PubSub client error', {
        service: 'redis-pubsub',
        error: err.message,
      });
    });

    await pubSubClient.connect();
    logger.info('Redis PubSub client connected', { service: 'redis-pubsub' });
    return pubSubClient;
  } catch (error) {
    logger.error('Failed to initialize Redis PubSub', {
      service: 'redis-pubsub',
      error: error.message,
    });
    throw error;
  }
};

export const redisGet = async (key) => {
  try {
    if (!redisClient) {
      return null;
    }
    return await redisClient.get(key);
  } catch (error) {
    logger.error('Redis GET error', {
      service: 'redis',
      key,
      error: error.message,
    });
    return null;
  }
};

export const redisSet = async (key, value, ttl = null) => {
  try {
    if (!redisClient) {
      return false;
    }

    if (ttl) {
      await redisClient.setEx(key, ttl, JSON.stringify(value));
    } else {
      await redisClient.set(key, JSON.stringify(value));
    }
    return true;
  } catch (error) {
    logger.error('Redis SET error', {
      service: 'redis',
      key,
      error: error.message,
    });
    return false;
  }
};

export const redisDelete = async (key) => {
  try {
    if (!redisClient) {
      return false;
    }
    await redisClient.del(key);
    return true;
  } catch (error) {
    logger.error('Redis DELETE error', {
      service: 'redis',
      key,
      error: error.message,
    });
    return false;
  }
};

export const redisPubSub = async (channel, message) => {
  try {
    if (!redisClient) {
      return false;
    }
    await redisClient.publish(channel, JSON.stringify(message));
    return true;
  } catch (error) {
    logger.error('Redis PUBLISH error', {
      service: 'redis',
      channel,
      error: error.message,
    });
    return false;
  }
};

export const redisSubscribe = async (channel, callback) => {
  try {
    if (!pubSubClient) {
      logger.error('PubSub client not initialized', { service: 'redis-pubsub' });
      return null;
    }

    await pubSubClient.subscribe(channel, (message) => {
      try {
        const parsed = JSON.parse(message);
        callback(parsed);
      } catch (error) {
        logger.error('Error parsing pubsub message', {
          service: 'redis-pubsub',
          channel,
          error: error.message,
        });
      }
    });

    logger.info('Subscribed to channel', {
      service: 'redis-pubsub',
      channel,
    });

    return async () => {
      await pubSubClient.unsubscribe(channel);
    };
  } catch (error) {
    logger.error('Redis SUBSCRIBE error', {
      service: 'redis-pubsub',
      channel,
      error: error.message,
    });
    return null;
  }
};

export const checkRedisHealth = async () => {
  try {
    if (!redisClient) {
      return { healthy: false, message: 'Redis client not initialized' };
    }
    const pong = await redisClient.ping();
    return { healthy: pong === 'PONG', message: 'Redis is healthy' };
  } catch (error) {
    logger.error('Redis health check failed', {
      service: 'redis',
      error: error.message,
    });
    return { healthy: false, message: error.message };
  }
};

export const closeRedis = async () => {
  try {
    if (redisClient) {
      await redisClient.quit();
    }
    if (pubSubClient) {
      await pubSubClient.quit();
    }
    logger.info('Redis clients closed', { service: 'redis' });
  } catch (error) {
    logger.error('Error closing Redis clients', {
      service: 'redis',
      error: error.message,
    });
  }
};

export { redisClient, pubSubClient };
