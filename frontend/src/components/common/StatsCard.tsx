'use client';

import { cn, getPriceChangeColor, formatPercent } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  label: string;
  value: string | number;
  change?: number;
  changePercent?: number;
  icon?: LucideIcon;
  className?: string;
  highlight?: boolean;
  color?: 'emerald' | 'red' | 'blue' | 'amber';
}

export function StatsCard({
  label,
  value,
  change,
  changePercent,
  icon: Icon,
  className,
  highlight = false,
  color = 'blue',
}: StatsCardProps) {
  const isPositive = changePercent ? changePercent > 0 : change ? change > 0 : false;
  const changeColor = isPositive ? 'text-emerald-400' : 'text-red-400';

  const colorClass = {
    emerald: 'from-emerald-400/10 to-emerald-400/5',
    red: 'from-red-400/10 to-red-400/5',
    blue: 'from-blue-400/10 to-blue-400/5',
    amber: 'from-amber-400/10 to-amber-400/5',
  }[color];

  return (
    <div
      className={cn(
        'card p-6 bg-gradient-to-br',
        colorClass,
        highlight && 'ring-2 ring-blue-500/50',
        className
      )}
    >
      <div className="flex items-center justify-between mb-4">
        <p className="text-slate-400 text-sm font-medium">{label}</p>
        {Icon && <Icon className="w-5 h-5 text-slate-500" />}
      </div>

      <div className="space-y-2">
        <div className="text-3xl font-bold text-slate-100">{value}</div>

        {changePercent !== undefined && (
          <div className={cn('text-sm font-medium', changeColor)}>
            {isPositive && '+'}
            {formatPercent(changePercent)}
          </div>
        )}

        {change !== undefined && changePercent === undefined && (
          <div className={cn('text-sm font-medium', changeColor)}>
            {isPositive && '+'}
            {change.toFixed(2)}
          </div>
        )}
      </div>
    </div>
  );
}

export default StatsCard;
