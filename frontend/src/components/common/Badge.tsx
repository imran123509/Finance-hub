'use client';

import { cn, getStatusColor, getSideBgColor } from '@/lib/utils';

interface BadgeProps {
  label: string;
  status?: 'active' | 'inactive' | 'pending' | 'success' | 'error' | 'warning';
  side?: 'BUY' | 'SELL';
  className?: string;
  variant?: 'filled' | 'outline';
}

export function Badge({
  label,
  status,
  side,
  className,
  variant = 'filled',
}: BadgeProps) {
  let colorClass = 'bg-slate-700/20 text-slate-400';

  if (side) {
    colorClass = getSideBgColor(side) + ' ' + (side === 'BUY' ? 'text-emerald-400' : 'text-red-400');
  } else if (status) {
    colorClass = getStatusColor(status);
  }

  return (
    <span
      className={cn(
        'badge',
        variant === 'outline' && 'border',
        colorClass,
        className
      )}
    >
      {label}
    </span>
  );
}

export default Badge;
