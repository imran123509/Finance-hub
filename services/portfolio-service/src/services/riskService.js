import * as holdingModel from '../models/holding.js';
import * as portfolioModel from '../models/portfolio.js';
import logger from '../utils/logger.js';
import { publishRiskAlert } from '../utils/kafka.js';
import config from '../config/index.js';

/**
 * Calculate concentration risk for a portfolio
 */
export async function calculateConcentrationRisk(userId) {
  try {
    const holdings = await holdingModel.getHoldingsByUserId(userId);
    const totalValue = await holdingModel.getTotalPortfolioValue(userId);

    if (totalValue === 0) {
      return {
        maxConcentration: 0,
        concentrationByHolding: [],
        riskLevel: 'low',
        violatesThreshold: false,
      };
    }

    const concentrationByHolding = holdings.map((holding) => {
      const holdingValue = parseFloat(holding.quantity) * parseFloat(holding.current_price);
      const concentration = holdingValue / totalValue;

      return {
        symbol: holding.symbol,
        concentration: parseFloat((concentration * 100).toFixed(2)),
        value: parseFloat(holdingValue.toFixed(2)),
      };
    });

    const maxConcentration = concentrationByHolding.length > 0
      ? Math.max(...concentrationByHolding.map((h) => h.concentration))
      : 0;

    const threshold = config.risk.maxConcentration * 100;
    const violatesThreshold = maxConcentration > threshold;
    const riskLevel = getRiskLevel(maxConcentration, threshold);

    return {
      maxConcentration,
      concentrationByHolding: concentrationByHolding.sort(
        (a, b) => b.concentration - a.concentration
      ),
      riskLevel,
      violatesThreshold,
      threshold,
    };
  } catch (error) {
    logger.error('Error calculating concentration risk', { userId, error });
    throw error;
  }
}

/**
 * Calculate sector exposure
 */
export async function calculateSectorExposure(userId, sectorMap) {
  try {
    const holdings = await holdingModel.getHoldingsByUserId(userId);
    const totalValue = await holdingModel.getTotalPortfolioValue(userId);

    if (totalValue === 0 || !sectorMap) {
      return {
        byHolding: [],
        bySector: [],
      };
    }

    const byHolding = holdings.map((holding) => {
      const holdingValue = parseFloat(holding.quantity) * parseFloat(holding.current_price);
      const sector = sectorMap[holding.symbol] || 'Unknown';

      return {
        symbol: holding.symbol,
        sector,
        value: parseFloat(holdingValue.toFixed(2)),
        percentage: parseFloat(((holdingValue / totalValue) * 100).toFixed(2)),
      };
    });

    // Aggregate by sector
    const sectorExposure = {};
    byHolding.forEach((holding) => {
      if (!sectorExposure[holding.sector]) {
        sectorExposure[holding.sector] = 0;
      }
      sectorExposure[holding.sector] += holding.percentage;
    });

    const bySector = Object.entries(sectorExposure)
      .map(([sector, percentage]) => ({
        sector,
        percentage: parseFloat(percentage.toFixed(2)),
      }))
      .sort((a, b) => b.percentage - a.percentage);

    return {
      byHolding,
      bySector,
    };
  } catch (error) {
    logger.error('Error calculating sector exposure', { userId, error });
    throw error;
  }
}

/**
 * Calculate beta against market
 */
export async function calculateBeta(userId, marketReturns, periodDays = 252) {
  try {
    const dailyReturns = await portfolioModel.calculateDailyReturns(userId, periodDays);

    if (dailyReturns.length < 2) {
      return {
        beta: 0,
        r2: 0,
        significantDataPoints: false,
      };
    }

    if (marketReturns.length < dailyReturns.length) {
      return {
        beta: 0,
        r2: 0,
        significantDataPoints: false,
      };
    }

    // Calculate returns
    const portfolioReturns = dailyReturns.map((dr) => parseFloat(dr.daily_return) || 0);
    const relevantMarketReturns = marketReturns.slice(-portfolioReturns.length);

    // Calculate mean returns
    const portfolioMean = portfolioReturns.reduce((a, b) => a + b, 0) / portfolioReturns.length;
    const marketMean = relevantMarketReturns.reduce((a, b) => a + b, 0) / relevantMarketReturns.length;

    // Calculate covariance and variance
    let covariance = 0;
    let marketVariance = 0;

    for (let i = 0; i < portfolioReturns.length; i++) {
      covariance += (portfolioReturns[i] - portfolioMean) * (relevantMarketReturns[i] - marketMean);
      marketVariance += Math.pow(relevantMarketReturns[i] - marketMean, 2);
    }

    covariance /= portfolioReturns.length;
    marketVariance /= portfolioReturns.length;

    const beta = marketVariance !== 0 ? covariance / marketVariance : 0;

    // Calculate R-squared
    const portfolioVariance = portfolioReturns.reduce(
      (sum, r) => sum + Math.pow(r - portfolioMean, 2),
      0
    ) / portfolioReturns.length;

    const r2 = portfolioVariance > 0 && marketVariance > 0
      ? (covariance * covariance) / (portfolioVariance * marketVariance)
      : 0;

    return {
      beta: parseFloat(beta.toFixed(4)),
      r2: parseFloat(r2.toFixed(4)),
      significantDataPoints: portfolioReturns.length >= 30,
      dataPoints: portfolioReturns.length,
    };
  } catch (error) {
    logger.error('Error calculating beta', { userId, error });
    throw error;
  }
}

/**
 * Calculate Value at Risk (VaR) using historical method
 */
export async function calculateValueAtRisk(userId, confidence = 0.95) {
  try {
    const dailyReturns = await portfolioModel.calculateDailyReturns(userId, 252);
    const totalValue = await holdingModel.getTotalPortfolioValue(userId);

    if (dailyReturns.length < 20) {
      return {
        var: 0,
        confidenceLevel: confidence,
        sufficientData: false,
      };
    }

    // Sort returns
    const returns = dailyReturns
      .map((dr) => parseFloat(dr.daily_return) || 0)
      .sort((a, b) => a - b);

    // Find VaR at confidence level
    const varIndex = Math.ceil(returns.length * (1 - confidence)) - 1;
    const varReturn = returns[Math.max(0, varIndex)];
    const var$ = totalValue * Math.abs(varReturn);

    return {
      var: parseFloat(var$.toFixed(2)),
      varPercentage: parseFloat((Math.abs(varReturn) * 100).toFixed(4)),
      confidenceLevel: confidence,
      dataPoints: returns.length,
      sufficientData: true,
    };
  } catch (error) {
    logger.error('Error calculating VaR', { userId, error });
    throw error;
  }
}

/**
 * Calculate maximum drawdown from snapshots
 */
export async function calculateMaxDrawdown(userId, days = 252) {
  try {
    const snapshots = await portfolioModel.getSnapshots(userId, days);

    if (snapshots.length < 2) {
      return {
        maxDrawdown: 0,
        drawdownPercentage: 0,
        peakValue: 0,
        troughValue: 0,
      };
    }

    let peak = 0;
    let maxDrawdown = 0;

    snapshots
      .reverse()
      .forEach((snapshot) => {
        const value = parseFloat(snapshot.total_value);
        if (value > peak) {
          peak = value;
        }

        const drawdown = (peak - value) / peak;
        if (drawdown > maxDrawdown) {
          maxDrawdown = drawdown;
        }
      });

    const maxDrawdownPercentage = maxDrawdown * 100;
    const peakValue = peak;
    const troughValue = peak * (1 - maxDrawdown);

    return {
      maxDrawdown: parseFloat(maxDrawdown.toFixed(4)),
      maxDrawdownPercentage: parseFloat(maxDrawdownPercentage.toFixed(2)),
      peakValue: parseFloat(peakValue.toFixed(2)),
      troughValue: parseFloat(troughValue.toFixed(2)),
    };
  } catch (error) {
    logger.error('Error calculating max drawdown', { userId, error });
    throw error;
  }
}

/**
 * Get comprehensive risk metrics
 */
export async function getRiskMetrics(userId, marketReturns = [], sectorMap = {}) {
  try {
    const concentration = await calculateConcentrationRisk(userId);
    const sector = await calculateSectorExposure(userId, sectorMap);
    const beta = await calculateBeta(userId, marketReturns);
    const var95 = await calculateValueAtRisk(userId, 0.95);
    const var99 = await calculateValueAtRisk(userId, 0.99);
    const drawdown = await calculateMaxDrawdown(userId);

    const riskScore = calculateRiskScore({
      concentration,
      beta,
      drawdown,
      var95,
    });

    return {
      concentration,
      sector,
      beta,
      var: {
        var95,
        var99,
      },
      drawdown,
      riskScore,
      lastUpdated: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Error getting risk metrics', { userId, error });
    throw error;
  }
}

/**
 * Calculate overall risk score (0-100)
 */
function calculateRiskScore(metrics) {
  let score = 0;

  // Concentration risk (0-30 points)
  if (metrics.concentration.violatesThreshold) {
    score += 30;
  } else {
    score += (metrics.concentration.maxConcentration / (metrics.concentration.threshold * 2)) * 30;
  }

  // Beta risk (0-20 points)
  const betaScore = Math.min(Math.abs(metrics.beta.beta) * 10, 20);
  score += betaScore;

  // Drawdown risk (0-30 points)
  const drawdownScore = Math.min(metrics.drawdown.maxDrawdownPercentage / 2, 30);
  score += drawdownScore;

  // VaR risk (0-20 points)
  const varScore = Math.min(metrics.var95.varPercentage / 2, 20);
  score += varScore;

  return parseFloat(Math.min(score, 100).toFixed(2));
}

/**
 * Check for risk threshold violations and publish alerts
 */
export async function checkRiskThresholds(userId) {
  try {
    const concentration = await calculateConcentrationRisk(userId);
    const drawdown = await calculateMaxDrawdown(userId);
    const alerts = [];

    // Concentration alert
    if (concentration.violatesThreshold) {
      alerts.push({
        type: 'CONCENTRATION_RISK',
        severity: 'HIGH',
        message: `Portfolio concentration risk exceeded: ${concentration.maxConcentration.toFixed(
          2
        )}% (threshold: ${concentration.threshold.toFixed(2)}%)`,
        value: concentration.maxConcentration,
      });

      await publishRiskAlert({
        userId,
        alertType: 'CONCENTRATION_RISK',
        severity: 'HIGH',
        details: concentration,
        timestamp: new Date().toISOString(),
      });
    }

    // Drawdown alert
    if (drawdown.maxDrawdownPercentage > config.risk.maxDrawdown * 100) {
      alerts.push({
        type: 'DRAWDOWN_RISK',
        severity: 'HIGH',
        message: `Portfolio drawdown exceeded: ${drawdown.maxDrawdownPercentage.toFixed(
          2
        )}% (threshold: ${(config.risk.maxDrawdown * 100).toFixed(2)}%)`,
        value: drawdown.maxDrawdownPercentage,
      });

      await publishRiskAlert({
        userId,
        alertType: 'DRAWDOWN_RISK',
        severity: 'HIGH',
        details: drawdown,
        timestamp: new Date().toISOString(),
      });
    }

    return alerts;
  } catch (error) {
    logger.error('Error checking risk thresholds', { userId, error });
    throw error;
  }
}

/**
 * Get risk level string based on percentage
 */
function getRiskLevel(current, threshold) {
  if (current < threshold * 0.5) return 'low';
  if (current < threshold * 0.75) return 'medium';
  if (current < threshold) return 'high';
  return 'critical';
}

export default {
  calculateConcentrationRisk,
  calculateSectorExposure,
  calculateBeta,
  calculateValueAtRisk,
  calculateMaxDrawdown,
  getRiskMetrics,
  checkRiskThresholds,
};
