'use client';

import useSWR from 'swr';
import { apiGet } from '@/lib/api';
import { Quote } from '@/types';

export function useMarketData(symbols: string[], refreshInterval = 5000) {
  const { data, error, isLoading, mutate } = useSWR(
    symbols.length > 0 ? `/quotes?symbols=${symbols.join(',')}` : null,
    (url: string) => apiGet<Quote[]>(url),
    {
      refreshInterval,
      revalidateOnFocus: true,
      dedupingInterval: 1000,
    }
  );

  return {
    quotes: data || [],
    isLoading,
    error,
    mutate,
  };
}

export function useQuote(symbol: string | null, refreshInterval = 5000) {
  const { data, error, isLoading, mutate } = useSWR(
    symbol ? `/quotes/${symbol}` : null,
    (url: string) => apiGet<Quote>(url),
    {
      refreshInterval,
      revalidateOnFocus: true,
      dedupingInterval: 1000,
    }
  );

  return {
    quote: data,
    isLoading,
    error,
    mutate,
  };
}

export function usePriceHistory(symbol: string, timeframe = '1h', limit = 100) {
  const { data, error, isLoading, mutate } = useSWR(
    `/prices/${symbol}?timeframe=${timeframe}&limit=${limit}`,
    (url: string) => apiGet<unknown>(url),
    {
      refreshInterval: 10000,
      revalidateOnFocus: false,
    }
  );

  return {
    history: data,
    isLoading,
    error,
    mutate,
  };
}
