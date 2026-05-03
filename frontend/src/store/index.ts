import { create } from 'zustand';
import {
  Quote,
  Order,
  Position,
  Strategy,
  Portfolio,
  Alert,
  BacktestResult,
  WebSocketMessage,
} from '@/types';

interface MarketState {
  quotes: Map<string, Quote>;
  lastUpdate: string;
  addQuote: (quote: Quote) => void;
  setQuotes: (quotes: Quote[]) => void;
  getQuote: (symbol: string) => Quote | undefined;
}

export const useMarketStore = create<MarketState>((set, get) => ({
  quotes: new Map(),
  lastUpdate: new Date().toISOString(),
  addQuote: (quote: Quote) =>
    set((state) => {
      const newQuotes = new Map(state.quotes);
      newQuotes.set(quote.symbol, quote);
      return {
        quotes: newQuotes,
        lastUpdate: new Date().toISOString(),
      };
    }),
  setQuotes: (quotes: Quote[]) =>
    set(() => {
      const newQuotes = new Map<string, Quote>();
      quotes.forEach((quote) => newQuotes.set(quote.symbol, quote));
      return {
        quotes: newQuotes,
        lastUpdate: new Date().toISOString(),
      };
    }),
  getQuote: (symbol: string) => get().quotes.get(symbol),
}));

interface PortfolioState {
  portfolio: Portfolio | null;
  positions: Position[];
  orders: Order[];
  setPortfolio: (portfolio: Portfolio) => void;
  updatePosition: (position: Position) => void;
  removePosition: (symbol: string) => void;
  addOrder: (order: Order) => void;
  updateOrder: (order: Order) => void;
  removeOrder: (orderId: string) => void;
}

export const usePortfolioStore = create<PortfolioState>((set, get) => ({
  portfolio: null,
  positions: [],
  orders: [],
  setPortfolio: (portfolio: Portfolio) =>
    set(() => ({
      portfolio,
      positions: portfolio.positions,
      orders: portfolio.orders,
    })),
  updatePosition: (position: Position) =>
    set((state) => {
      const updated = state.positions.map((p) =>
        p.symbol === position.symbol ? position : p
      );
      if (!updated.some((p) => p.symbol === position.symbol)) {
        updated.push(position);
      }
      return { positions: updated };
    }),
  removePosition: (symbol: string) =>
    set((state) => ({
      positions: state.positions.filter((p) => p.symbol !== symbol),
    })),
  addOrder: (order: Order) =>
    set((state) => ({
      orders: [order, ...state.orders],
    })),
  updateOrder: (order: Order) =>
    set((state) => ({
      orders: state.orders.map((o) => (o.id === order.id ? order : o)),
    })),
  removeOrder: (orderId: string) =>
    set((state) => ({
      orders: state.orders.filter((o) => o.id !== orderId),
    })),
}));

interface StrategyState {
  strategies: Strategy[];
  activeStrategies: Strategy[];
  addStrategy: (strategy: Strategy) => void;
  updateStrategy: (strategy: Strategy) => void;
  removeStrategy: (id: string) => void;
  setStrategies: (strategies: Strategy[]) => void;
}

export const useStrategyStore = create<StrategyState>((set, get) => ({
  strategies: [],
  activeStrategies: [],
  addStrategy: (strategy: Strategy) =>
    set((state) => ({
      strategies: [strategy, ...state.strategies],
      activeStrategies:
        strategy.status === 'ACTIVE'
          ? [strategy, ...state.activeStrategies]
          : state.activeStrategies,
    })),
  updateStrategy: (strategy: Strategy) =>
    set((state) => {
      const updated = state.strategies.map((s) => (s.id === strategy.id ? strategy : s));
      const updatedActive = state.activeStrategies.map((s) =>
        s.id === strategy.id ? strategy : s
      );
      const filtered =
        strategy.status === 'ACTIVE'
          ? updatedActive
          : updatedActive.filter((s) => s.id !== strategy.id);

      return {
        strategies: updated,
        activeStrategies: filtered,
      };
    }),
  removeStrategy: (id: string) =>
    set((state) => ({
      strategies: state.strategies.filter((s) => s.id !== id),
      activeStrategies: state.activeStrategies.filter((s) => s.id !== id),
    })),
  setStrategies: (strategies: Strategy[]) =>
    set(() => ({
      strategies,
      activeStrategies: strategies.filter((s) => s.status === 'ACTIVE'),
    })),
}));

interface AlertState {
  alerts: Alert[];
  addAlert: (alert: Alert) => void;
  removeAlert: (id: string) => void;
  clearAlerts: () => void;
}

export const useAlertStore = create<AlertState>((set) => ({
  alerts: [],
  addAlert: (alert: Alert) =>
    set((state) => {
      const alerts = [alert, ...state.alerts].slice(0, 50);
      if (alert.dismissible !== false) {
        setTimeout(() => {
          set((s) => ({
            alerts: s.alerts.filter((a) => a.id !== alert.id),
          }));
        }, 5000);
      }
      return { alerts };
    }),
  removeAlert: (id: string) =>
    set((state) => ({
      alerts: state.alerts.filter((a) => a.id !== id),
    })),
  clearAlerts: () => set(() => ({ alerts: [] })),
}));

interface WebSocketState {
  isConnected: boolean;
  reconnecting: boolean;
  setConnected: (connected: boolean) => void;
  setReconnecting: (reconnecting: boolean) => void;
}

export const useWebSocketStore = create<WebSocketState>((set) => ({
  isConnected: false,
  reconnecting: false,
  setConnected: (connected: boolean) => set(() => ({ isConnected: connected })),
  setReconnecting: (reconnecting: boolean) => set(() => ({ reconnecting })),
}));

interface BacktestState {
  results: BacktestResult[];
  currentResult: BacktestResult | null;
  isRunning: boolean;
  addResult: (result: BacktestResult) => void;
  setCurrentResult: (result: BacktestResult | null) => void;
  setIsRunning: (running: boolean) => void;
}

export const useBacktestStore = create<BacktestState>((set) => ({
  results: [],
  currentResult: null,
  isRunning: false,
  addResult: (result: BacktestResult) =>
    set((state) => ({
      results: [result, ...state.results],
    })),
  setCurrentResult: (result: BacktestResult | null) =>
    set(() => ({
      currentResult: result,
    })),
  setIsRunning: (running: boolean) =>
    set(() => ({
      isRunning: running,
    })),
}));

interface AppState {
  theme: 'dark' | 'light';
  sidebarOpen: boolean;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  theme: 'dark',
  sidebarOpen: true,
  toggleTheme: () =>
    set((state) => ({
      theme: state.theme === 'dark' ? 'light' : 'dark',
    })),
  toggleSidebar: () =>
    set((state) => ({
      sidebarOpen: !state.sidebarOpen,
    })),
  setSidebarOpen: (open: boolean) =>
    set(() => ({
      sidebarOpen: open,
    })),
}));
