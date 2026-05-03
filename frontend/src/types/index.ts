/* Market Data Types */
export interface Quote {
  symbol: string;
  price: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change: number;
  changePercent: number;
  timestamp: string;
}

export interface OHLCV {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PriceData {
  symbol: string;
  data: OHLCV[];
  lastUpdate: string;
}

/* Trading Types */
export interface Order {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price?: number;
  type: 'MARKET' | 'LIMIT' | 'STOP';
  status: 'PENDING' | 'FILLED' | 'PARTIAL' | 'CANCELLED' | 'REJECTED';
  filledQuantity: number;
  createdAt: string;
  updatedAt: string;
  avgFillPrice?: number;
}

export interface Trade {
  id: string;
  orderId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  commission: number;
  executedAt: string;
  pnl?: number;
}

export interface Position {
  symbol: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  realizedPnL: number;
}

/* Portfolio Types */
export interface Portfolio {
  id: string;
  totalValue: number;
  totalCost: number;
  cash: number;
  equity: number;
  positions: Position[];
  orders: Order[];
  trades: Trade[];
  totalPnL: number;
  totalPnLPercent: number;
  lastUpdate: string;
}

export interface PortfolioMetrics {
  totalValue: number;
  dayChange: number;
  dayChangePercent: number;
  unrealizedPnL: number;
  realizedPnL: number;
  totalPnL: number;
  sharpeRatio: number;
  maxDrawdown: number;
  winRate: number;
  profitFactor: number;
}

/* Strategy Types */
export interface Strategy {
  id: string;
  name: string;
  description: string;
  type: 'TREND' | 'MEAN_REVERSION' | 'MOMENTUM' | 'ARBITRAGE' | 'CUSTOM';
  status: 'ACTIVE' | 'STOPPED' | 'PAUSED' | 'ERROR';
  parameters: Record<string, unknown>;
  performance: {
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRate: number;
    totalPnL: number;
    sharpeRatio: number;
  };
  createdAt: string;
  updatedAt: string;
  lastRun?: string;
}

export interface StrategyConfig {
  symbols: string[];
  timeframe: '1m' | '5m' | '15m' | '1h' | '4h' | '1d';
  maxPositionSize: number;
  riskPerTrade: number;
  stopLossPercent: number;
  takeProfitPercent: number;
}

/* Backtesting Types */
export interface BacktestConfig {
  strategy: string;
  symbols: string[];
  startDate: string;
  endDate: string;
  initialCapital: number;
  positionSize: number;
  slippage: number;
  commission: number;
}

export interface BacktestResult {
  id: string;
  strategy: string;
  startDate: string;
  endDate: string;
  initialCapital: number;
  finalCapital: number;
  totalReturn: number;
  totalReturnPercent: number;
  sharpeRatio: number;
  maxDrawdown: number;
  winRate: number;
  profitFactor: number;
  trades: Trade[];
  equityCurve: EquityPoint[];
  drawdown: DrawdownPoint[];
  createdAt: string;
}

export interface EquityPoint {
  date: string;
  equity: number;
  cash: number;
  drawdown: number;
}

export interface DrawdownPoint {
  date: string;
  drawdown: number;
}

/* WebSocket Types */
export interface WebSocketMessage {
  type: 'PRICE_UPDATE' | 'ORDER_UPDATE' | 'POSITION_UPDATE' | 'ALERT' | 'HEARTBEAT';
  data: unknown;
  timestamp: string;
}

export interface PriceUpdateMessage {
  type: 'PRICE_UPDATE';
  data: {
    symbol: string;
    quote: Quote;
  };
  timestamp: string;
}

export interface OrderUpdateMessage {
  type: 'ORDER_UPDATE';
  data: {
    order: Order;
  };
  timestamp: string;
}

export interface AlertMessage {
  type: 'ALERT';
  data: {
    id: string;
    level: 'INFO' | 'WARNING' | 'ERROR';
    message: string;
  };
  timestamp: string;
}

/* UI State Types */
export interface Alert {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  timestamp: string;
  dismissible?: boolean;
}

export interface AppError extends Error {
  code?: string;
  status?: number;
  details?: unknown;
}

export interface LoadingState {
  isLoading: boolean;
  error?: AppError;
  data?: unknown;
}

/* API Response Types */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

/* Charts Data */
export interface ChartDataPoint {
  date: string;
  value: number;
  color?: string;
}

export interface EquityChartData {
  date: string;
  equity: number;
  benchmark?: number;
}

export interface PnLChartData {
  date: string;
  pnl: number;
  cumulativePnL: number;
}
