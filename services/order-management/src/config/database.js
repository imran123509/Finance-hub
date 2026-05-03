import pg from 'pg';
import config from './index.js';
import logger from '../utils/logger.js';

const { Pool } = pg;

const pool = new Pool(config.DATABASE);

pool.on('error', (err) => {
  logger.error('Unexpected error on idle client', err);
});

pool.on('connect', () => {
  logger.debug('New database connection established');
});

/**
 * Initialize database schema
 */
export async function initializeDatabase() {
  const client = await pool.connect();
  try {
    logger.info('Initializing database schema...');

    // Create orders table
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        symbol VARCHAR(20) NOT NULL,
        side VARCHAR(10) NOT NULL CHECK (side IN ('BUY', 'SELL')),
        type VARCHAR(20) NOT NULL CHECK (type IN ('MARKET', 'LIMIT', 'STOP_LOSS')),
        quantity NUMERIC(18, 8) NOT NULL,
        price NUMERIC(18, 8),
        filled_quantity NUMERIC(18, 8) DEFAULT 0,
        avg_fill_price NUMERIC(18, 8),
        status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
          CHECK (status IN ('PENDING', 'SUBMITTED', 'PARTIALLY_FILLED', 'FILLED', 'CANCELLED', 'REJECTED', 'EXPIRED')),
        strategy_id VARCHAR(255),
        error_message TEXT,
        retry_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
      CREATE INDEX IF NOT EXISTS idx_orders_symbol ON orders(symbol);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_strategy_id ON orders(strategy_id);
      CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
      CREATE INDEX IF NOT EXISTS idx_orders_user_status ON orders(user_id, status);
    `);

    // Create fills table
    await client.query(`
      CREATE TABLE IF NOT EXISTS fills (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        user_id VARCHAR(255) NOT NULL,
        symbol VARCHAR(20) NOT NULL,
        side VARCHAR(10) NOT NULL,
        quantity NUMERIC(18, 8) NOT NULL,
        price NUMERIC(18, 8) NOT NULL,
        total_value NUMERIC(18, 2) NOT NULL,
        execution_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_fills_order_id ON fills(order_id);
      CREATE INDEX IF NOT EXISTS idx_fills_user_id ON fills(user_id);
      CREATE INDEX IF NOT EXISTS idx_fills_created_at ON fills(created_at);
    `);

    // Create audit table
    await client.query(`
      CREATE TABLE IF NOT EXISTS order_audit (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        action VARCHAR(50) NOT NULL,
        old_status VARCHAR(20),
        new_status VARCHAR(20),
        details JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_audit_order_id ON order_audit(order_id);
      CREATE INDEX IF NOT EXISTS idx_audit_created_at ON order_audit(created_at);
    `);

    logger.info('Database schema initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize database schema', error);
    throw error;
  } finally {
    client.release();
  }
}

export default pool;
