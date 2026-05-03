import pg from 'pg';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { config } from './index.js';
import logger from '../utils/logger.js';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const pool = new Pool(config.postgres);

pool.on('error', (err) => {
  logger.error('Unexpected error on idle client', err);
});

pool.on('connect', () => {
  logger.debug('New client connected to database');
});

/**
 * Initialize database schema
 */
export async function initializeDatabase() {
  const client = await pool.connect();
  try {
    logger.info('Initializing database schema...');

    // Holdings table
    await client.query(`
      CREATE TABLE IF NOT EXISTS holdings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL,
        symbol VARCHAR(10) NOT NULL,
        quantity DECIMAL(20, 8) NOT NULL,
        avg_cost DECIMAL(20, 10) NOT NULL,
        current_price DECIMAL(20, 10) NOT NULL,
        unrealized_pnl DECIMAL(20, 2) NOT NULL DEFAULT 0,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, symbol)
      );

      CREATE INDEX IF NOT EXISTS idx_holdings_user_id ON holdings(user_id);
      CREATE INDEX IF NOT EXISTS idx_holdings_symbol ON holdings(symbol);
      CREATE INDEX IF NOT EXISTS idx_holdings_updated_at ON holdings(updated_at);
    `);

    // Transactions table
    await client.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL,
        symbol VARCHAR(10) NOT NULL,
        side VARCHAR(4) NOT NULL CHECK (side IN ('BUY', 'SELL')),
        quantity DECIMAL(20, 8) NOT NULL,
        price DECIMAL(20, 10) NOT NULL,
        fees DECIMAL(20, 2) NOT NULL DEFAULT 0,
        realized_pnl DECIMAL(20, 2),
        strategy_id VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_symbol ON transactions(symbol);
      CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
      CREATE INDEX IF NOT EXISTS idx_transactions_strategy_id ON transactions(strategy_id);
    `);

    // Portfolio snapshots table
    await client.query(`
      CREATE TABLE IF NOT EXISTS portfolio_snapshots (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL,
        total_value DECIMAL(20, 2) NOT NULL,
        cash DECIMAL(20, 2) NOT NULL,
        invested DECIMAL(20, 2) NOT NULL,
        total_pnl DECIMAL(20, 2) NOT NULL,
        total_return DECIMAL(10, 6) NOT NULL,
        snapshot_date DATE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, snapshot_date)
      );

      CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_user_id ON portfolio_snapshots(user_id);
      CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_date ON portfolio_snapshots(snapshot_date);
    `);

    // Portfolio metadata table
    await client.query(`
      CREATE TABLE IF NOT EXISTS portfolio_metadata (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL UNIQUE,
        initial_cash DECIMAL(20, 2) NOT NULL DEFAULT 0,
        high_water_mark DECIMAL(20, 2) NOT NULL DEFAULT 0,
        peak_date TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_portfolio_metadata_user_id ON portfolio_metadata(user_id);
    `);

    logger.info('Database schema initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize database schema', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Execute a query
 */
export async function query(text, params = []) {
  try {
    const result = await pool.query(text, params);
    return result;
  } catch (error) {
    logger.error('Database query error', { text, error });
    throw error;
  }
}

/**
 * Get database health status
 */
export async function getHealth() {
  try {
    const result = await pool.query('SELECT NOW()');
    return {
      status: 'healthy',
      timestamp: result.rows[0].now,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message,
    };
  }
}

/**
 * Close database connection pool
 */
export async function closePool() {
  await pool.end();
  logger.info('Database connection pool closed');
}

export { pool };
