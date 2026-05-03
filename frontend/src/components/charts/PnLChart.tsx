'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { PnLChartData } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';

interface PnLChartProps {
  data: PnLChartData[];
  height?: number;
}

export function PnLChart({
  data,
  height = 400,
}: PnLChartProps) {
  const chartData = data.map((item) => ({
    ...item,
    dateStr: formatDate(item.date, 'MMM dd'),
  }));

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: unknown[] }) => {
    if (!active || !payload || !Array.isArray(payload) || payload.length === 0) return null;

    const data = payload[0].payload as PnLChartData & { dateStr: string };
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-3 text-sm">
        <p className="text-slate-300 font-medium">{data.dateStr}</p>
        <p className={data.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}>
          Daily: {formatCurrency(data.pnl)}
        </p>
        <p className="text-blue-400">Cumulative: {formatCurrency(data.cumulativePnL)}</p>
      </div>
    );
  };

  return (
    <div className="card p-6">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Daily P&L</h3>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis
            dataKey="dateStr"
            stroke="#94a3b8"
            style={{ fontSize: '12px' }}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis
            stroke="#94a3b8"
            style={{ fontSize: '12px' }}
            width={100}
            tickFormatter={(value) => formatCurrency(value as number, { compact: true })}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar
            dataKey="pnl"
            fill="#3b82f6"
            radius={[4, 4, 0, 0]}
            shape={<CustomBar />}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function CustomBar(props: {
  fill?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: { pnl: number };
}) {
  const { x = 0, y = 0, width = 0, height = 0, payload } = props;
  const isPositive = (payload?.pnl ?? 0) >= 0;
  const fill = isPositive ? '#10b981' : '#ef4444';

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={fill}
        radius={[4, 4, 0, 0]}
      />
    </g>
  );
}

export default PnLChart;
