'use client';

import { usePortfolioStore } from '@/store';
import { StatsCard } from '@/components/common/StatsCard';
import { DataTable, Column } from '@/components/common/DataTable';
import { Position, Trade } from '@/types';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { EquityChart } from '@/components/charts/EquityChart';
import { PnLChart } from '@/components/charts/PnLChart';
import { TrendingUp, TrendingDown, Percent, DollarSign } from 'lucide-react';

export default function PortfolioPage() {
  const portfolio = usePortfolioStore((state) => state.portfolio);
  const positions = usePortfolioStore((state) => state.positions);

  const totalValue = portfolio?.totalValue ?? 0;
  const totalPnL = portfolio?.totalPnL ?? 0;
  const totalPnLPercent = portfolio?.totalPnLPercent ?? 0;
  const cashAvailable = portfolio?.cash ?? 0;

  const positionColumns: Column<Position>[] = [
    {
      key: 'symbol',
      label: 'Symbol',
      sortable: true,
      render: (value) => (
        <span className="font-mono font-semibold text-slate-100">{value}</span>
      ),
    },
    {
      key: 'quantity',
      label: 'Quantity',
      sortable: true,
      render: (value) => <span>{Number(value).toLocaleString()}</span>,
    },
    {
      key: 'avgCost',
      label: 'Avg Cost',
      sortable: true,
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'currentPrice',
      label: 'Current Price',
      sortable: true,
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'marketValue',
      label: 'Market Value',
      sortable: true,
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'unrealizedPnL',
      label: 'Unrealized P&L',
      sortable: true,
      render: (value, row) => (
        <div className="text-right">
          <div
            className={
              (value as number) >= 0
                ? 'text-emerald-400'
                : 'text-red-400'
            }
          >
            {(value as number) >= 0 && '+'}
            {formatCurrency(value as number)}
          </div>
          <div className="text-xs text-slate-400">
            {row.unrealizedPnLPercent >= 0 && '+'}
            {formatPercent(row.unrealizedPnLPercent)}
          </div>
        </div>
      ),
    },
  ];

  const tradeColumns: Column<Trade>[] = [
    {
      key: 'symbol',
      label: 'Symbol',
      sortable: true,
      render: (value) => <span className="font-mono font-semibold">{value}</span>,
    },
    {
      key: 'side',
      label: 'Side',
      render: (value) => (
        <span className={value === 'BUY' ? 'text-emerald-400' : 'text-red-400'}>
          {value}
        </span>
      ),
    },
    {
      key: 'quantity',
      label: 'Quantity',
      render: (value) => <span>{Number(value).toLocaleString()}</span>,
    },
    {
      key: 'price',
      label: 'Price',
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'commission',
      label: 'Commission',
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'pnl',
      label: 'P&L',
      render: (value) => {
        if (value === undefined) return '-';
        return (
          <span
            className={
              (value as number) >= 0
                ? 'text-emerald-400'
                : 'text-red-400'
            }
          >
            {(value as number) >= 0 && '+'}
            {formatCurrency(value as number)}
          </span>
        );
      },
    },
  ];

  const mockEquityData = [
    { date: '2024-01-01', equity: 100000, benchmark: 100000 },
    { date: '2024-01-02', equity: 101500, benchmark: 100500 },
    { date: '2024-01-03', equity: 103200, benchmark: 101200 },
    { date: '2024-01-04', equity: 102800, benchmark: 101800 },
    { date: '2024-01-05', equity: 105600, benchmark: 103200 },
  ];

  const mockPnLData = [
    { date: '2024-01-01', pnl: 0, cumulativePnL: 0 },
    { date: '2024-01-02', pnl: 1500, cumulativePnL: 1500 },
    { date: '2024-01-03', pnl: 1700, cumulativePnL: 3200 },
    { date: '2024-01-04', pnl: -400, cumulativePnL: 2800 },
    { date: '2024-01-05', pnl: 2800, cumulativePnL: 5600 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold text-slate-100 mb-2">Portfolio</h1>
        <p className="text-slate-400">Monitor your holdings and performance.</p>
      </div>

      {/* Summary Stats */}
      <div className="trading-grid">
        <StatsCard
          label="Portfolio Value"
          value={formatCurrency(totalValue)}
          changePercent={totalPnLPercent}
          icon={DollarSign}
          color="blue"
          highlight
        />
        <StatsCard
          label="Total P&L"
          value={formatCurrency(totalPnL)}
          changePercent={totalPnLPercent}
          icon={TrendingUp}
          color={totalPnL >= 0 ? 'emerald' : 'red'}
        />
        <StatsCard
          label="Cash Available"
          value={formatCurrency(cashAvailable)}
          icon={DollarSign}
          color="amber"
        />
        <StatsCard
          label="Positions"
          value={positions.length}
          icon={Percent}
          color="blue"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EquityChart data={mockEquityData} height={350} showBenchmark />
        <PnLChart data={mockPnLData} height={350} />
      </div>

      {/* Holdings Table */}
      <div>
        <h2 className="text-2xl font-bold text-slate-100 mb-4">Holdings</h2>
        <DataTable
          columns={positionColumns}
          data={positions}
          emptyState={
            <div className="text-center py-12">
              <p className="text-slate-400">No positions</p>
            </div>
          }
        />
      </div>

      {/* Transaction History */}
      <div>
        <h2 className="text-2xl font-bold text-slate-100 mb-4">Recent Trades</h2>
        <DataTable
          columns={tradeColumns}
          data={portfolio?.trades?.slice(0, 20) ?? []}
          emptyState={
            <div className="text-center py-12">
              <p className="text-slate-400">No trades</p>
            </div>
          }
        />
      </div>
    </div>
  );
}
