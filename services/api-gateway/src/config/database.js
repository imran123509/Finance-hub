import pkg from 'pg';
import { config } from './index.js';
import { logger } from '../utils/logger.js';

const { Pool } = pkg;

const pool = new Pool({
  host: config.database.host,
  port: config.database.port,
  user: config.database.user,
  password: config.database.password,
  database: config.database.database,
  max: config.database.max,
  idleTimeoutMillis: config.database.idleTimeoutMillis,
  connectionTimeoutMillis: config.database.connectionTimeoutMillis,
});

pool.on('connect', () => {
  logger.info('Database pool: connection established', {
    service: 'database',
  });
});

pool.on('error', (err, client) => {
  logger.error('Database pool error', {
    service: 'database',
    error: err.message,
    errorStack: err.stack,
  });
});

// Health check function
export const checkDatabaseHealth = async () => {
  try {
    const client = await pool.connect();
    await client.query('SELECT NOW()');
    client.release();
    return { healthy: true, message: 'Database connection successful' };
  } catch (error) {
    logger.error('Database health check failed', {
      service: 'database',
      error: error.message,
    });
    return { healthy: false, message: error.message };
  }
};

// Query execution wrapper
export const query = async (text, params = []) => {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    if (duration > 1000) {
      logger.warn('Slow query detected', {
        service: 'database',
        query: text.substring(0, 100),
        duration,
      });
    }
    return result;
  } catch (error) {
    logger.error('Database query error', {
      service: 'database',
      query: text.substring(0, 100),
      error: error.message,
    });
    throw error;
  }
};

// Get a client from the pool for transactions
export const getClient = async () => {
  return await pool.connect();
};

// Graceful shutdown
export const closePool = async () => {
  await pool.end();
  logger.info('Database pool closed', { service: 'database' });
};

export default pool;
