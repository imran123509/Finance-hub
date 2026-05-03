'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { EquityChartData } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';

interface EquityChartProps {
  data: EquityChartData[];
  height?: number;
  showBenchmark?: boolean;
}

export function EquityChart({
  data,
  height = 400,
  showBenchmark = false,
}: EquityChartProps) {
  const chartData = data.map((item) => ({
    ...item,
    dateStr: formatDate(item.date, 'MMM dd'),
  }));

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: unknown[] }) => {
    if (!active || !payload || !Array.isArray(payload) || payload.length === 0) return null;

    const data = payload[0].payload as EquityChartData & { dateStr: string };
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-3 text-sm">
        <p className="text-slate-300 font-medium">{data.dateStr}</p>
        <p className="text-blue-400">Equity: {formatCurrency(data.equity)}</p>
        {data.benchmark && (
          <p className="text-slate-400">Benchmark: {formatCurrency(data.benchmark)}</p>
        )}
      </div>
    );
  };

  return (
    <div className="card p-6">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Portfolio Equity Curve</h3>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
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
          {showBenchmark && <Legend />}
          <Line
            type="monotone"
            dataKey="equity"
            stroke="#10b981"
            strokeWidth={2}
            dot={false}
            name="Portfolio"
          />
          {showBenchmark && (
            <Line
              type="monotone"
              dataKey="benchmark"
              stroke="#94a3b8"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
              name="Benchmark"
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default EquityChart;
