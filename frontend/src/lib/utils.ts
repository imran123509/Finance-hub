import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistance } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  value: number,
  options?: {
    decimals?: number;
    symbol?: string;
    compact?: boolean;
  }
): string {
  const { decimals = 2, symbol = '$', compact = false } = options || {};

  if (compact && Math.abs(value) >= 1000000) {
    return `${symbol}${(value / 1000000).toFixed(1)}M`;
  }
  if (compact && Math.abs(value) >= 1000) {
    return `${symbol}${(value / 1000).toFixed(1)}K`;
  }

  return `${symbol}${value.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export function formatPercent(
  value: number,
  options?: { decimals?: number; showSign?: boolean }
): string {
  const { decimals = 2, showSign = true } = options || {};
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatNumber(
  value: number,
  options?: { decimals?: number; compact?: boolean }
): string {
  const { decimals = 0, compact = false } = options || {};

  if (compact && Math.abs(value) >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M`;
  }
  if (compact && Math.abs(value) >= 1000) {
    return `${(value / 1000).toFixed(1)}K`;
  }

  return value.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatDate(
  date: string | Date,
  formatStr: string = 'MMM dd, yyyy'
): string {
  return format(new Date(date), formatStr);
}

export function formatDateTime(
  date: string | Date,
  formatStr: string = 'MMM dd, yyyy HH:mm:ss'
): string {
  return format(new Date(date), formatStr);
}

export function formatTimeDistance(date: string | Date): string {
  return formatDistance(new Date(date), new Date(), { addSuffix: true });
}

export function formatTime(date: string | Date, formatStr: string = 'HH:mm:ss'): string {
  return format(new Date(date), formatStr);
}

export function getPriceChangeColor(change: number): string {
  if (change > 0) return 'text-emerald-400';
  if (change < 0) return 'text-red-400';
  return 'text-slate-400';
}

export function getPriceChangeBgColor(change: number): string {
  if (change > 0) return 'bg-emerald-400/10 text-emerald-400';
  if (change < 0) return 'bg-red-400/10 text-red-400';
  return 'bg-slate-700/20 text-slate-400';
}

export function getStatusColor(status: string): string {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
    case 'FILLED':
    case 'SUCCESS':
      return 'bg-emerald-400/10 text-emerald-400';
    case 'PENDING':
    case 'PARTIAL':
      return 'bg-blue-400/10 text-blue-400';
    case 'CANCELLED':
    case 'REJECTED':
      return 'bg-red-400/10 text-red-400';
    case 'PAUSED':
      return 'bg-yellow-400/10 text-yellow-400';
    default:
      return 'bg-slate-700/20 text-slate-400';
  }
}

export function getSideColor(side: 'BUY' | 'SELL'): string {
  return side === 'BUY' ? 'text-emerald-400' : 'text-red-400';
}

export function getSideBgColor(side: 'BUY' | 'SELL'): string {
  return side === 'BUY' ? 'bg-emerald-400/10' : 'bg-red-400/10';
}

export function abbreviateAddress(address: string, chars: number = 4): string {
  if (!address) return '';
  if (address.length <= chars * 2) return address;
  return `${address.substring(0, chars)}...${address.substring(address.length - chars)}`;
}

export function calculateReturn(initial: number, final: number): number {
  if (initial === 0) return 0;
  return ((final - initial) / Math.abs(initial)) * 100;
}

export function calculatePercentChange(before: number, after: number): number {
  if (before === 0) return 0;
  return ((after - before) / Math.abs(before)) * 100;
}

export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function getChartGradientId(id: string): string {
  return `gradient-${id}`;
}

export function formatVolume(volume: number): string {
  if (volume >= 1000000) {
    return `${(volume / 1000000).toFixed(1)}M`;
  }
  if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1)}K`;
  }
  return volume.toString();
}

export function parseJWT<T>(token: string): T | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const decoded = JSON.parse(atob(parts[1]));
    return decoded as T;
  } catch (error) {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const decoded = parseJWT<{ exp?: number }>(token);
  if (!decoded?.exp) return true;

  const currentTime = Math.floor(Date.now() / 1000);
  return decoded.exp < currentTime;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;

  return function debounced(...args: Parameters<T>) {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      func(...args);
    }, wait);
  };
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;

  return function throttled(...args: Parameters<T>) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
