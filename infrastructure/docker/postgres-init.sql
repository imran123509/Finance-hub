-- Trading Hub Database Initialization Script
-- Creates all necessary tables and indexes for the finance trading platform

-- Create UUID extension if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create ENUM types
CREATE TYPE user_role AS ENUM ('admin', 'trader', 'analyst', 'viewer');
CREATE TYPE order_status AS ENUM ('pending', 'open', 'partially_filled', 'filled', 'cancelled', 'rejected');
CREATE TYPE order_type AS ENUM ('market', 'limit', 'stop', 'stop_limit');
CREATE TYPE order_side AS ENUM ('buy', 'sell');
CREATE TYPE strategy_status AS ENUM ('draft', 'active', 'paused', 'stopped', 'archived');
CREATE TYPE backtest_status AS ENUM ('queued', 'running', 'completed', 'failed');

-- Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'trader',
    api_key VARCHAR(255) UNIQUE NOT NULL,
    api_key_secret VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    two_factor_enabled BOOLEAN DEFAULT false,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_api_key ON users(api_key);
CREATE INDEX idx_users_role ON users(role);

-- Orders Table
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    order_type order_type NOT NULL,
    order_side order_side NOT NULL,
    quantity NUMERIC(18,8) NOT NULL,
    price NUMERIC(18,8),
    stop_price NUMERIC(18,8),
    status order_status NOT NULL DEFAULT 'pending',
    filled_quantity NUMERIC(18,8) DEFAULT 0,
    average_fill_price NUMERIC(18,8),
    commission NUMERIC(18,8) DEFAULT 0,
    strategy_id UUID,
    expiration TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    executed_at TIMESTAMP
);

CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_symbol ON orders(symbol);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_orders_strategy_id ON orders(strategy_id);
CREATE INDEX idx_orders_user_symbol ON orders(user_id, symbol);

-- Holdings Table
CREATE TABLE holdings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    quantity NUMERIC(18,8) NOT NULL DEFAULT 0,
    average_cost NUMERIC(18,8),
    current_price NUMERIC(18,8),
    market_value NUMERIC(18,8),
    unrealized_gain_loss NUMERIC(18,8),
    unrealized_gain_loss_percent NUMERIC(18,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_holdings_user_id ON holdings(user_id);
CREATE INDEX idx_holdings_symbol ON holdings(symbol);
CREATE INDEX idx_holdings_user_symbol ON holdings(user_id, symbol);
CREATE UNIQUE INDEX idx_holdings_unique_user_symbol ON holdings(user_id, symbol);

-- Transactions Table
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    transaction_type VARCHAR(50) NOT NULL,
    quantity NUMERIC(18,8) NOT NULL,
    price NUMERIC(18,8) NOT NULL,
    commission NUMERIC(18,8) DEFAULT 0,
    net_amount NUMERIC(18,8),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_transactions_user_id ON transactions(user_id);
CREATE INDEX idx_transactions_order_id ON transactions(order_id);
CREATE INDEX idx_transactions_symbol ON transactions(symbol);
CREATE INDEX idx_transactions_created_at ON transactions(created_at);
CREATE INDEX idx_transactions_user_created ON transactions(user_id, created_at);

-- Portfolio Snapshots Table
CREATE TABLE portfolio_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total_value NUMERIC(18,8) NOT NULL,
    cash_balance NUMERIC(18,8) NOT NULL,
    stocks_value NUMERIC(18,8) DEFAULT 0,
    total_invested NUMERIC(18,8),
    total_gain_loss NUMERIC(18,8),
    total_gain_loss_percent NUMERIC(18,2),
    daily_gain_loss NUMERIC(18,8),
    daily_gain_loss_percent NUMERIC(18,2),
    snapshot_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_portfolio_snapshots_user_id ON portfolio_snapshots(user_id);
CREATE INDEX idx_portfolio_snapshots_date ON portfolio_snapshots(snapshot_date);
CREATE INDEX idx_portfolio_snapshots_user_date ON portfolio_snapshots(user_id, snapshot_date DESC);

-- Strategies Table
CREATE TABLE strategies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    strategy_type VARCHAR(50) NOT NULL,
    params JSONB,
    status strategy_status NOT NULL DEFAULT 'draft',
    is_template BOOLEAN DEFAULT false,
    risk_level VARCHAR(20),
    expected_annual_return NUMERIC(18,2),
    max_drawdown NUMERIC(18,2),
    deployed_at TIMESTAMP,
    stopped_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_strategies_user_id ON strategies(user_id);
CREATE INDEX idx_strategies_status ON strategies(status);
CREATE INDEX idx_strategies_type ON strategies(strategy_type);
CREATE INDEX idx_strategies_created_at ON strategies(created_at);
CREATE INDEX idx_strategies_user_status ON strategies(user_id, status);

-- Backtest Results Table
CREATE TABLE backtest_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    strategy_id UUID NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    params JSONB,
    results JSONB,
    status backtest_status NOT NULL DEFAULT 'queued',
    total_return NUMERIC(18,2),
    annual_return NUMERIC(18,2),
    sharpe_ratio NUMERIC(18,4),
    max_drawdown NUMERIC(18,2),
    win_rate NUMERIC(18,2),
    total_trades INTEGER,
    profit_factor NUMERIC(18,4),
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_backtest_results_strategy_id ON backtest_results(strategy_id);
CREATE INDEX idx_backtest_results_user_id ON backtest_results(user_id);
CREATE INDEX idx_backtest_results_status ON backtest_results(status);
CREATE INDEX idx_backtest_results_created_at ON backtest_results(created_at DESC);
CREATE INDEX idx_backtest_results_strategy_created ON backtest_results(strategy_id, created_at DESC);

-- Market Data Cache Table
CREATE TABLE market_data_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    symbol VARCHAR(20) NOT NULL,
    timeframe VARCHAR(10) NOT NULL,
    open_price NUMERIC(18,8),
    high_price NUMERIC(18,8),
    low_price NUMERIC(18,8),
    close_price NUMERIC(18,8),
    volume BIGINT,
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_market_data_cache_symbol ON market_data_cache(symbol);
CREATE INDEX idx_market_data_cache_timeframe ON market_data_cache(timeframe);
CREATE INDEX idx_market_data_cache_timestamp ON market_data_cache(timestamp);
CREATE INDEX idx_market_data_cache_symbol_timestamp ON market_data_cache(symbol, timestamp DESC);

-- API Activity Logs Table
CREATE TABLE api_activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    endpoint VARCHAR(255),
    method VARCHAR(10),
    status_code INTEGER,
    response_time_ms INTEGER,
    user_agent TEXT,
    ip_address INET,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_api_activity_logs_user_id ON api_activity_logs(user_id);
CREATE INDEX idx_api_activity_logs_created_at ON api_activity_logs(created_at);
CREATE INDEX idx_api_activity_logs_endpoint ON api_activity_logs(endpoint);

-- Alerts Table
CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL,
    symbol VARCHAR(20),
    trigger_price NUMERIC(18,8),
    condition VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    triggered_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_alerts_user_id ON alerts(user_id);
CREATE INDEX idx_alerts_symbol ON alerts(symbol);
CREATE INDEX idx_alerts_is_active ON alerts(is_active);

-- Insert Default Admin User
-- Password: admin123 (hashed with bcrypt, this is a placeholder)
INSERT INTO users (email, password_hash, role, api_key)
VALUES (
    'admin@trading-hub.local',
    '$2b$10$KK6W5qgNmRQGHQs2r/2V..8l9p8h5F5X5X5X5X5X5X5X5X5X5X5X5',
    'admin',
    'admin-api-key-change-in-production'
) ON CONFLICT DO NOTHING;

-- Create Updated At Trigger Function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply Updated At Triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_holdings_updated_at BEFORE UPDATE ON holdings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_strategies_updated_at BEFORE UPDATE ON strategies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_alerts_updated_at BEFORE UPDATE ON alerts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Grant Permissions
GRANT CONNECT ON DATABASE trading_hub TO trading_hub;
GRANT USAGE ON SCHEMA public TO trading_hub;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO trading_hub;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO trading_hub;

-- Create Partition Table for Orders (time-based partitioning for large datasets)
-- This is optional but recommended for production systems with high order volume
-- CREATE TABLE orders_2024_q1 PARTITION OF orders
--     FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');
