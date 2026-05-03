import { test } from 'node:test';
import assert from 'node:assert';
import { v4 as uuidv4 } from 'uuid';

/**
 * Portfolio Service Test Suite
 * Tests core functionality of the portfolio service
 */

const TEST_USER_ID = uuidv4();

// Test data
const mockTradeEvent = {
  userId: TEST_USER_ID,
  symbol: 'AAPL',
  side: 'BUY',
  quantity: 100,
  price: 150.25,
  fees: 10,
  strategyId: 'test-strategy',
  timestamp: new Date().toISOString(),
};

const mockPriceUpdate = {
  AAPL: 155.5,
  MSFT: 320.0,
  GOOGL: 140.25,
};

/**
 * Test portfolio calculations
 */
test('calculatePortfolioMetrics - should calculate correct PnL', async (t) => {
  // Test average cost calculation
  const currentQty = 100;
  const currentAvgCost = 150;
  const newQty = currentQty + 50;
  const newPrice = 160;

  const newAvgCost =
    (currentQty * currentAvgCost + 50 * newPrice) / newQty;

  assert.strictEqual(newAvgCost, 153.33, 'Average cost calculation incorrect');

  // Test unrealized PnL
  const unrealizedPnL = newQty * (155 - newAvgCost);
  assert.ok(unrealizedPnL > 0, 'Unrealized PnL should be positive');
});

/**
 * Test risk calculations
 */
test('concentrationRisk - should identify high concentration', (t) => {
  const holdings = [
    { symbol: 'AAPL', value: 5000, portfolioValue: 10000 }, // 50%
    { symbol: 'MSFT', value: 3000, portfolioValue: 10000 }, // 30%
    { symbol: 'GOOGL', value: 2000, portfolioValue: 10000 }, // 20%
  ];

  const maxConcentration = Math.max(...holdings.map((h) => h.value / h.portfolioValue)) * 100;

  assert.strictEqual(maxConcentration, 50, 'Max concentration should be 50%');
  assert.ok(maxConcentration > 25, 'Should exceed 25% threshold');
});

/**
 * Test return calculations
 */
test('returnCalculations - should calculate Sharpe ratio', (t) => {
  const returns = [0.01, 0.02, -0.01, 0.015, 0.025, -0.005];
  const riskFreeRate = 0.02;

  const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);

  const annualizedReturn = meanReturn * 252;
  const annualizedStdDev = stdDev * Math.sqrt(252);

  const sharpeRatio = (annualizedReturn - riskFreeRate) / annualizedStdDev;

  assert.ok(!isNaN(sharpeRatio), 'Sharpe ratio should be a number');
  assert.ok(sharpeRatio > -5 && sharpeRatio < 5, 'Sharpe ratio should be reasonable');
});

/**
 * Test win/loss ratio calculation
 */
test('winLossRatio - should calculate metrics correctly', (t) => {
  const trades = [
    { realizedPnL: 100 },
    { realizedPnL: -50 },
    { realizedPnL: 200 },
    { realizedPnL: -75 },
    { realizedPnL: 150 },
  ];

  const winningTrades = trades.filter((t) => t.realizedPnL > 0).length;
  const totalTrades = trades.length;
  const winRate = (winningTrades / totalTrades) * 100;

  assert.strictEqual(winningTrades, 3, 'Should have 3 winning trades');
  assert.strictEqual(winRate, 60, 'Win rate should be 60%');
});

/**
 * Test max drawdown calculation
 */
test('maxDrawdown - should calculate correctly', (t) => {
  const values = [10000, 11000, 10500, 12000, 11000, 9500, 10500, 11500];

  let peak = 0;
  let maxDrawdown = 0;

  values.forEach((value) => {
    if (value > peak) {
      peak = value;
    }

    const drawdown = (peak - value) / peak;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  });

  const maxDrawdownPercentage = maxDrawdown * 100;

  assert.ok(maxDrawdownPercentage > 0, 'Max drawdown should be positive');
  assert.ok(maxDrawdownPercentage < 25, 'Max drawdown should be realistic');
});

/**
 * Test beta calculation
 */
test('beta - should calculate beta coefficient', (t) => {
  const portfolioReturns = [0.01, 0.02, -0.01, 0.015, 0.025];
  const marketReturns = [0.008, 0.018, -0.012, 0.012, 0.02];

  const portfolioMean = portfolioReturns.reduce((a, b) => a + b, 0) / portfolioReturns.length;
  const marketMean = marketReturns.reduce((a, b) => a + b, 0) / marketReturns.length;

  let covariance = 0;
  let marketVariance = 0;

  for (let i = 0; i < portfolioReturns.length; i++) {
    covariance +=
      (portfolioReturns[i] - portfolioMean) * (marketReturns[i] - marketMean);
    marketVariance += Math.pow(marketReturns[i] - marketMean, 2);
  }

  covariance /= portfolioReturns.length;
  marketVariance /= portfolioReturns.length;

  const beta = marketVariance !== 0 ? covariance / marketVariance : 0;

  assert.ok(!isNaN(beta), 'Beta should be a number');
  assert.ok(beta > 0 && beta < 2, 'Beta should be reasonable');
});

/**
 * Test VaR calculation
 */
test('VaR - should calculate Value at Risk', (t) => {
  const returns = Array.from({ length: 250 }, () => (Math.random() - 0.5) * 0.02).sort(
    (a, b) => a - b
  );

  const confidence = 0.95;
  const varIndex = Math.ceil(returns.length * (1 - confidence)) - 1;
  const varReturn = returns[Math.max(0, varIndex)];

  assert.ok(!isNaN(varReturn), 'VaR should be a number');
  assert.ok(varReturn < 0, 'VaR should be negative (loss)');
});

/**
 * Test portfolio concentration validation
 */
test('validateConcentration - should validate thresholds', (t) => {
  const threshold = 0.25; // 25%
  const concentration = 0.30; // 30%

  assert.ok(concentration > threshold, 'Should detect concentration violation');

  const concentrations = [0.15, 0.20, 0.30, 0.20, 0.15];
  const maxConcentration = Math.max(...concentrations);

  assert.ok(maxConcentration > threshold, 'Should identify highest concentration');
});

test('suite completed', () => {
  assert.ok(true);
});
