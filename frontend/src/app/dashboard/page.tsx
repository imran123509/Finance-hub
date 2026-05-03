'use client';

import { useEffect, useState } from 'react';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useMarketStore, usePortfolioStore, useAlertStore } from '@/store';
import { StatsCard } from '@/components/common/StatsCard';
import { PriceChart } from '@/components/charts/PriceChart';
import { EquityChart } from '@/components/charts/EquityChart';
import { OrderBook } from '@/components/trading/OrderBook';
import { TradeHistory } from '@/components/trading/TradeHistory';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Badge } from '@/components/common/Badge';
import { formatCurrency, formatPercent } from '@/lib/utils';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Zap,
  Activity,
} from 'lucide-react';

export default function DashboardPage() {
  const { isConnected } = useWebSocket();
  const quotes = useMarketStore((state) => Array.from(state.quotes.values()));
  const portfolio = usePortfolioStore((state) => state.portfolio);
  const orders = usePortfolioStore((state) => state.orders);
  const alerts = useAlertStore((state) => state.alerts);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(false);
  }, []);

  // Mock data for demonstration
  const topMovers = quotes.slice(0, 4).map((quote) => ({
    symbol: quote.symbol,
    price: quote.price,
    change: quote.changePercent,
  }));

  const mockEquityData = [
    { date: '2024-01-01', equity: 100000, benchmark: 100000 },
    { date: '2024-01-02', equity: 101500, benchmark: 100500 },
    { date: '2024-01-03', equity: 103200, benchmark: 101200 },
    { date: '2024-01-04', equity: 102800, benchmark: 101800 },
    { date: '2024-01-05', equity: 105600, benchmark: 103200 },
  ];

  const mockPriceData = [
    { time: '2024-01-01T09:00:00', open: 150, high: 152, low: 149, close: 151, volume: 1000000 },
    { time: '2024-01-02T09:00:00', open: 151, high: 154, low: 150, close: 153, volume: 1200000 },
    { time: '2024-01-03T09:00:00', open: 153, high: 155, low: 152, close: 154, volume: 1100000 },
    { time: '2024-01-04T09:00:00', open: 154, high: 156, low: 153, close: 155, volume: 1300000 },
    { time: '2024-01-05T09:00:00', open: 155, high: 158, low: 154, close: 157, volume: 1400000 },
  ];

  const portfolioValue = portfolio?.totalValue ?? 100000;
  const portfolioReturn = portfolio?.totalPnLPercent ?? 5.6;
  const totalPnL = portfolio?.totalPnL ?? 5600;
  const equityPercent = portfolio?.equity ? (portfolio.equity / portfolioValue) * 100 : 50;

  if (isLoading) {
    return <LoadingSpinner message="Loading dashboard..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-bold text-slate-100 mb-2">Dashboard</h1>
        <p className="text-slate-400">Welcome back! Here's your trading overview.</p>
      </div>

      {/* Key Metrics */}
      <div className="trading-grid">
        <StatsCard
          label="Portfolio Value"
          value={formatCurrency(portfolioValue)}
          changePercent={portfolioReturn}
          icon={DollarSign}
          color="blue"
          highlight
        />
        <StatsCard
          label="Today's P&L"
          value={formatCurrency(totalPnL)}
          changePercent={portfolioReturn}
          icon={TrendingUp}
          color={totalPnL >= 0 ? 'emerald' : 'red'}
        />
        <StatsCard
          label="Equity"
          value={formatCurrency(portfolio?.equity ?? 0)}
          change={equityPercent}
          icon={Activity}
          color="blue"
        />
        <StatsCard
          label="Cash Available"
          value={formatCurrency(portfolio?.cash ?? 0)}
          icon={Zap}
          color="amber"
        />
      </div>

      {/* Top Movers & Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Movers */}
        <div className="card p-6 lg:col-span-1">
          <h3 className="text-lg font-semibold text-slate-100 mb-4">Top Movers</h3>
          <div className="space-y-4">
            {topMovers.length === 0 ? (
              <p className="text-slate-400 text-sm">No market data available</p>
            ) : (
              topMovers.map((mover) => (
                <div
                  key={mover.symbol}
                  className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <div>
                    <p className="font-mono font-semibold text-slate-100">
                      {mover.symbol}
                    </p>
                    <p className="text-sm text-slate-400">
                      {formatCurrency(mover.price)}
                    </p>
                  </div>
                  <div
                    className={
                      mover.change >= 0
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }
                  >
                    <div className="text-sm font-semibold">
                      {mover.change >= 0 ? '+' : ''}
                      {mover.change.toFixed(2)}%
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Price Chart */}
        <div className="lg:col-span-2">
          <PriceChart data={mockPriceData} symbol="BTC/USD" height={300} />
        </div>
      </div>

      {/* Equity Curve */}
      <EquityChart data={mockEquityData} height={350} showBenchmark />

      {/* Orders & Trades Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <OrderBook
          orders={orders.filter((o) =>
            ['PENDING', 'PARTIAL'].includes(o.status)
          )}
        />
        <TradeHistory
          trades={portfolio?.trades?.slice(0, 10) ?? []}
          limit={10}
        />
      </div>

      {/* Alerts Panel */}
      {alerts.length > 0 && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-slate-100 mb-4">
            Recent Alerts
          </h3>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {alerts.slice(0, 5).map((alert) => (
              <div
                key={alert.id}
                className={`p-3 rounded-lg text-sm ${
                  alert.type === 'error'
                    ? 'bg-red-500/10 text-red-400'
                    : alert.type === 'warning'
                      ? 'bg-amber-500/10 text-amber-400'
                      : alert.type === 'success'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-blue-500/10 text-blue-400'
                }`}
              >
                {alert.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
