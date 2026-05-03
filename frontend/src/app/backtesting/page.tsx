'use client';

import { useState } from 'react';
import { useBacktestStore, useStrategyStore } from '@/store';
import { StatsCard } from '@/components/common/StatsCard';
import { EquityChart } from '@/components/charts/EquityChart';
import { DataTable, Column } from '@/components/common/DataTable';
import { BacktestResult, Trade } from '@/types';
import { formatCurrency, formatPercent, formatDate } from '@/lib/utils';
import { Play, Download } from 'lucide-react';

export default function BacktestingPage() {
  const results = useBacktestStore((state) => state.results);
  const currentResult = useBacktestStore((state) => state.currentResult);
  const isRunning = useBacktestStore((state) => state.isRunning);
  const strategies = useStrategyStore((state) => state.strategies);

  const [formData, setFormData] = useState({
    strategy: strategies[0]?.id || '',
    symbols: 'AAPL,GOOGL,MSFT',
    startDate: '2023-01-01',
    endDate: '2024-01-01',
    initialCapital: 100000,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'initialCapital' ? parseFloat(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // TODO: Implement backtest submission
    console.log('Running backtest:', formData);
  };

  const resultColumns: Column<BacktestResult>[] = [
    {
      key: 'strategy',
      label: 'Strategy',
      sortable: true,
    },
    {
      key: 'startDate',
      label: 'Period',
      render: (_value, row) =>
        `${formatDate(row.startDate, 'MMM dd')} - ${formatDate(row.endDate, 'MMM dd')}`,
    },
    {
      key: 'initialCapital',
      label: 'Initial',
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'finalCapital',
      label: 'Final',
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'totalReturnPercent',
      label: 'Return',
      sortable: true,
      render: (value) => (
        <span className={Number(value) >= 0 ? 'text-emerald-400' : 'text-red-400'}>
          {Number(value) >= 0 && '+'}
          {formatPercent(Number(value))}
        </span>
      ),
    },
    {
      key: 'sharpeRatio',
      label: 'Sharpe',
      render: (value) => (Number(value) ?? 0).toFixed(2),
    },
    {
      key: 'maxDrawdown',
      label: 'Max DD',
      render: (value) => formatPercent(Number(value)),
    },
    {
      key: 'winRate',
      label: 'Win Rate',
      render: (value) => formatPercent(Number(value)),
    },
  ];

  const tradeColumns: Column<Trade>[] = [
    {
      key: 'symbol',
      label: 'Symbol',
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
      label: 'Qty',
      render: (value) => Number(value).toLocaleString(),
    },
    {
      key: 'price',
      label: 'Price',
      render: (value) => formatCurrency(value as number),
    },
    {
      key: 'pnl',
      label: 'P&L',
      render: (value) => (
        <span className={Number(value) >= 0 ? 'text-emerald-400' : 'text-red-400'}>
          {Number(value) >= 0 && '+'}
          {formatCurrency(Number(value))}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold text-slate-100 mb-2">Backtesting</h1>
        <p className="text-slate-400">Test and optimize your trading strategies.</p>
      </div>

      {/* Backtest Form */}
      <div className="card p-6">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Run Backtest</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Strategy
              </label>
              <select
                name="strategy"
                value={formData.strategy}
                onChange={handleChange}
                className="input-base"
                disabled={isRunning}
              >
                <option value="">Select a strategy</option>
                {strategies.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Symbols
              </label>
              <input
                type="text"
                name="symbols"
                value={formData.symbols}
                onChange={handleChange}
                placeholder="AAPL,GOOGL,MSFT"
                className="input-base"
                disabled={isRunning}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Start Date
              </label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                className="input-base"
                disabled={isRunning}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                End Date
              </label>
              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                onChange={handleChange}
                className="input-base"
                disabled={isRunning}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Initial Capital
              </label>
              <input
                type="number"
                name="initialCapital"
                value={formData.initialCapital}
                onChange={handleChange}
                placeholder="100000"
                className="input-base"
                disabled={isRunning}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isRunning}
            className="button-primary w-full md:w-auto"
          >
            <Play className="w-4 h-4 mr-2" />
            {isRunning ? 'Running...' : 'Run Backtest'}
          </button>
        </form>
      </div>

      {/* Current Result Summary */}
      {currentResult && (
        <>
          <div className="trading-grid">
            <StatsCard
              label="Total Return"
              value={formatPercent(currentResult.totalReturnPercent)}
              changePercent={currentResult.totalReturnPercent}
              color={currentResult.totalReturnPercent >= 0 ? 'emerald' : 'red'}
            />
            <StatsCard
              label="Sharpe Ratio"
              value={currentResult.sharpeRatio.toFixed(2)}
              color="blue"
            />
            <StatsCard
              label="Max Drawdown"
              value={formatPercent(currentResult.maxDrawdown)}
              color="red"
            />
            <StatsCard
              label="Win Rate"
              value={formatPercent(currentResult.winRate)}
              color={currentResult.winRate >= 50 ? 'emerald' : 'red'}
            />
          </div>

          {/* Equity Curve */}
          <EquityChart data={currentResult.equityCurve} height={350} />

          {/* Trades Table */}
          <div>
            <h3 className="text-lg font-semibold text-slate-100 mb-4">Trades</h3>
            <DataTable
              columns={tradeColumns}
              data={currentResult.trades}
              emptyState={<p className="text-slate-400">No trades</p>}
            />
          </div>
        </>
      )}

      {/* Previous Results */}
      {results.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-100">Previous Results</h3>
            <button className="button-secondary text-sm">
              <Download className="w-4 h-4 mr-2" />
              Export
            </button>
          </div>
          <DataTable
            columns={resultColumns}
            data={results}
            emptyState={<p className="text-slate-400">No results yet</p>}
          />
        </div>
      )}
    </div>
  );
}
