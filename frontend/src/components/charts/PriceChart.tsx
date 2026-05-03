'use client';

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
} from 'recharts';
import { OHLCV } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';

interface PriceChartProps {
  data: OHLCV[];
  symbol: string;
  height?: number;
  showVolume?: boolean;
}

interface ChartData extends OHLCV {
  date: string;
}

export function PriceChart({
  data,
  symbol,
  height = 400,
  showVolume = true,
}: PriceChartProps) {
  const chartData: ChartData[] = data.map((item) => ({
    ...item,
    date: formatDate(item.time, 'MMM dd'),
  }));

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: unknown[] }) => {
    if (!active || !payload || !Array.isArray(payload) || payload.length === 0) return null;

    const data = payload[0].payload as ChartData;
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-3 text-sm">
        <p className="text-slate-300 font-medium">{data.date}</p>
        <p className="text-blue-400">O: {formatCurrency(data.open)}</p>
        <p className="text-emerald-400">H: {formatCurrency(data.high)}</p>
        <p className="text-red-400">L: {formatCurrency(data.low)}</p>
        <p className="text-slate-300">C: {formatCurrency(data.close)}</p>
      </div>
    );
  };

  if (showVolume) {
    return (
      <div className="card p-6">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">{symbol} Price Chart</h3>
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis
              dataKey="date"
              stroke="#94a3b8"
              style={{ fontSize: '12px' }}
              angle={-45}
              textAnchor="end"
              height={80}
            />
            <YAxis
              yAxisId="left"
              stroke="#94a3b8"
              style={{ fontSize: '12px' }}
              width={80}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="#94a3b8"
              style={{ fontSize: '12px' }}
              width={80}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="close"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={false}
              yAxisId="left"
            />
            <Bar
              dataKey="volume"
              fill="#0ea5e9"
              opacity={0.3}
              yAxisId="right"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="card p-6">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">{symbol} Price Chart</h3>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis
            dataKey="date"
            stroke="#94a3b8"
            style={{ fontSize: '12px' }}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis
            stroke="#94a3b8"
            style={{ fontSize: '12px' }}
            width={80}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey="close"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default PriceChart;
