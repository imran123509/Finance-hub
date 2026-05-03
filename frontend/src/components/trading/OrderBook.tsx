'use client';

import { Order } from '@/types';
import { DataTable, Column } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { formatCurrency, formatDate, getSideColor } from '@/lib/utils';
import { Trash2 } from 'lucide-react';

interface OrderBookProps {
  orders: Order[];
  onCancel?: (orderId: string) => Promise<void>;
}

export function OrderBook({ orders, onCancel }: OrderBookProps) {
  const columns: Column<Order>[] = [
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
      key: 'type',
      label: 'Type',
      sortable: true,
    },
    {
      key: 'price',
      label: 'Price',
      render: (value) => (value ? formatCurrency(value as number) : 'Market'),
    },
    {
      key: 'filledQuantity',
      label: 'Filled',
      render: (value, row) =>
        `${Number(value).toLocaleString()} / ${Number(row.quantity).toLocaleString()}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (value) => <Badge status={String(value).toLowerCase() as any} label={String(value)} />,
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      render: (value) => formatDate(value as string, 'HH:mm:ss'),
    },
    {
      key: 'id',
      label: 'Actions',
      render: (value, row) => (
        <button
          onClick={() => onCancel && onCancel(value as string)}
          disabled={row.status === 'FILLED' || row.status === 'CANCELLED'}
          className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          title="Cancel order"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="card p-6">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Active Orders</h3>
      <DataTable
        columns={columns}
        data={orders}
        emptyState={
          <div className="text-center py-8">
            <p className="text-slate-400">No active orders</p>
          </div>
        }
      />
    </div>
  );
}

export default OrderBook;
