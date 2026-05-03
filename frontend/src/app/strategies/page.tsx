'use client';

import { useState } from 'react';
import { useStrategyStore } from '@/store';
import { StatsCard } from '@/components/common/StatsCard';
import { Badge } from '@/components/common/Badge';
import { DataTable, Column } from '@/components/common/DataTable';
import { Strategy } from '@/types';
import { formatPercent, formatCurrency } from '@/lib/utils';
import { Play, Square, Edit2, Trash2 } from 'lucide-react';

export default function StrategiesPage() {
  const strategies = useStrategyStore((state) => state.strategies);
  const [selectedStrategy, setSelectedStrategy] = useState<Strategy | null>(null);

  const activeStrategies = strategies.filter((s) => s.status === 'ACTIVE');
  const totalPnL = strategies.reduce((sum, s) => sum + (s.performance.totalPnL || 0), 0);
  const avgWinRate = strategies.length > 0
    ? strategies.reduce((sum, s) => sum + s.performance.winRate, 0) / strategies.length
    : 0;

  const columns: Column<Strategy>[] = [
    {
      key: 'name',
      label: 'Strategy',
      sortable: true,
      render: (value) => <span className="font-semibold">{value}</span>,
    },
    {
      key: 'type',
      label: 'Type',
      sortable: true,
    },
    {
      key: 'status',
      label: 'Status',
      render: (value) => (
        <Badge status={String(value).toLowerCase() as any} label={String(value)} />
      ),
    },
    {
      key: 'performance',
      label: 'Win Rate',
      render: (_value, row) => formatPercent(row.performance.winRate),
    },
    {
      key: 'performance',
      label: 'Total Trades',
      render: (_value, row) => row.performance.totalTrades.toString(),
    },
    {
      key: 'performance',
      label: 'P&L',
      render: (_value, row) => (
        <span
          className={
            row.performance.totalPnL >= 0
              ? 'text-emerald-400'
              : 'text-red-400'
          }
        >
          {row.performance.totalPnL >= 0 && '+'}
          {formatCurrency(row.performance.totalPnL)}
        </span>
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      render: (value, row) => (
        <div className="flex items-center gap-2">
          <button
            className="p-2 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded transition-colors"
            title={row.status === 'ACTIVE' ? 'Stop' : 'Start'}
          >
            {row.status === 'ACTIVE' ? (
              <Square className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
          <button
            className="p-2 text-slate-400 hover:text-slate-300 hover:bg-slate-700 rounded transition-colors"
            title="Edit"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold text-slate-100 mb-2">Strategies</h1>
        <p className="text-slate-400">Manage and monitor your trading strategies.</p>
      </div>

      {/* Summary Stats */}
      <div className="trading-grid">
        <StatsCard
          label="Active Strategies"
          value={activeStrategies.length}
          color="blue"
        />
        <StatsCard
          label="Total P&L"
          value={formatCurrency(totalPnL)}
          changePercent={totalPnL >= 0 ? 5 : -5}
          color={totalPnL >= 0 ? 'emerald' : 'red'}
        />
        <StatsCard
          label="Avg Win Rate"
          value={formatPercent(avgWinRate)}
          color="blue"
        />
        <StatsCard
          label="Total Strategies"
          value={strategies.length}
          color="blue"
        />
      </div>

      {/* New Strategy Button */}
      <div className="flex justify-end">
        <button className="button-primary">
          <Play className="w-4 h-4 mr-2" />
          Create Strategy
        </button>
      </div>

      {/* Strategies Table */}
      <DataTable
        columns={columns}
        data={strategies}
        emptyState={
          <div className="text-center py-12">
            <p className="text-slate-400 mb-4">No strategies configured yet</p>
            <button className="button-primary">Create Your First Strategy</button>
          </div>
        }
      />

      {/* Strategy Details Panel */}
      {selectedStrategy && (
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-100">
              {selectedStrategy.name}
            </h3>
            <button
              onClick={() => setSelectedStrategy(null)}
              className="text-slate-400 hover:text-slate-300"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-400 mb-1">Type</p>
              <p className="font-semibold text-slate-100">{selectedStrategy.type}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Status</p>
              <Badge
                status={selectedStrategy.status.toLowerCase() as any}
                label={selectedStrategy.status}
              />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Total Trades</p>
              <p className="font-semibold text-slate-100">
                {selectedStrategy.performance.totalTrades}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Win Rate</p>
              <p className="font-semibold text-emerald-400">
                {formatPercent(selectedStrategy.performance.winRate)}
              </p>
            </div>
          </div>

          <p className="text-slate-400 text-sm mt-6">
            {selectedStrategy.description}
          </p>
        </div>
      )}
    </div>
  );
}
