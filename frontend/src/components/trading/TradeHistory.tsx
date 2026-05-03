'use client';

import { Trade } from '@/types';
import { DataTable, Column } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { formatCurrency, formatDate, formatPercent } from '@/lib/utils';

interface TradeHistoryProps {
  trades: Trade[];
  limit?: number;
}

export function TradeHistory({ trades, limit = 50 }: TradeHistoryProps) {
  const displayedTrades = trades.slice(0, limit);

  const columns: Column<Trade>[] = [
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
        <Badge side={value as 'BUY' | 'SELL'} label={value as string} />
      ),
    },
    {
      key: 'quantity',
      label: 'Quantity',
      sortable: true,
      render: (value) => <span>{Number(value).toLocaleString()}</span>,
    },
    {
      key: 'price',
      label: 'Price',
      sortable: true,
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
        const pnl = value as number | undefined;
        if (pnl === undefined) return '-';
        const isPositive = pnl >= 0;
        return (
          <span className={isPositive ? 'text-emerald-400' : 'text-red-400'}>
            {isPositive && '+'}
            {formatCurrency(pnl)}
          </span>
        );
      },
    },
    {
      key: 'executedAt',
      label: 'Executed',
      sortable: true,
      render: (value) => formatDate(value as string, 'MMM dd HH:mm:ss'),
    },
  ];

  return (
    <div className="card p-6">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Trade History</h3>
      <DataTable
        columns={columns}
        data={displayedTrades}
        emptyState={
          <div className="text-center py-8">
            <p className="text-slate-400">No trades yet</p>
          </div>
        }
      />
    </div>
  );
}

export default TradeHistory;
