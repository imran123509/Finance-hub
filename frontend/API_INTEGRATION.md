# API Integration Guide

This document outlines all API endpoints and WebSocket events that the frontend expects from the backend services.

## REST API Endpoints

### Base URL
```
NEXT_PUBLIC_API_BASE_URL = http://localhost:3001/api
```

### Authentication
All requests include Authorization header:
```
Authorization: Bearer {JWT_TOKEN}
```

### Market Data Endpoints

#### Get Multiple Quotes
```
GET /api/quotes?symbols=AAPL,GOOGL,MSFT
Response: Quote[]
```

#### Get Single Quote
```
GET /api/quotes/{symbol}
Response: Quote
```

#### Get Price History
```
GET /api/prices/{symbol}?timeframe=1h&limit=100
Response: OHLCV[]

Query Parameters:
- timeframe: '1m' | '5m' | '15m' | '1h' | '4h' | '1d'
- limit: number (default: 100)
```

### Portfolio Endpoints

#### Get Portfolio Summary
```
GET /api/portfolio
Response: Portfolio

{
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
```

#### Get Positions
```
GET /api/positions
Response: Position[]

{
  symbol: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  realizedPnL: number;
}
```

### Order Endpoints

#### Get All Orders
```
GET /api/orders
Response: Order[]
```

#### Place Order
```
POST /api/orders
Body: {
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  type: 'MARKET' | 'LIMIT' | 'STOP';
  price?: number;
  stopPrice?: number;
}
Response: Order
```

#### Update Order
```
PATCH /api/orders/{orderId}
Body: Partial<Order>
Response: Order
```

#### Cancel Order
```
DELETE /api/orders/{orderId}
Response: { success: boolean }
```

### Strategy Endpoints

#### Get All Strategies
```
GET /api/strategies
Response: Strategy[]

{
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
```

#### Create Strategy
```
POST /api/strategies
Body: Omit<Strategy, 'id' | 'createdAt' | 'updatedAt'>
Response: Strategy
```

#### Update Strategy
```
PATCH /api/strategies/{id}
Body: Partial<Strategy>
Response: Strategy
```

#### Deploy Strategy
```
POST /api/strategies/{id}/deploy
Response: { success: boolean }
```

#### Stop Strategy
```
POST /api/strategies/{id}/stop
Response: { success: boolean }
```

#### Delete Strategy
```
DELETE /api/strategies/{id}
Response: { success: boolean }
```

### Backtest Endpoints

#### Get Backtest Results
```
GET /api/backtests
Response: BacktestResult[]

{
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
```

#### Run Backtest
```
POST /api/backtests/run
Body: {
  strategy: string;
  symbols: string[];
  startDate: string;
  endDate: string;
  initialCapital: number;
  positionSize?: number;
  slippage?: number;
  commission?: number;
}
Response: BacktestResult
```

### Settings Endpoints

#### Get User Settings
```
GET /api/settings
Response: {
  apiKey?: string;
  tradingMode: 'LIVE' | 'PAPER';
  riskPerTrade: number;
  maxPositionSize: number;
  maxDailyLoss: number;
  enableAlerts: boolean;
}
```

#### Update Settings
```
PATCH /api/settings
Body: Partial<Settings>
Response: Settings
```

## WebSocket Events

### Base URL
```
NEXT_PUBLIC_WS_URL = ws://localhost:3002
```

### Connection
```typescript
const ws = new WebSocket(
  `${wsUrl}?token=${authToken}`
);
```

### Subscribe to Channel
```typescript
ws.send(JSON.stringify({
  type: 'SUBSCRIBE',
  channel: 'prices:AAPL'
}));
```

### Unsubscribe from Channel
```typescript
ws.send(JSON.stringify({
  type: 'UNSUBSCRIBE',
  channel: 'prices:AAPL'
}));
```

### Incoming Messages

#### Price Update
```typescript
{
  type: 'PRICE_UPDATE';
  data: {
    symbol: string;
    quote: Quote;
  };
  timestamp: string;
}
```

#### Order Update
```typescript
{
  type: 'ORDER_UPDATE';
  data: {
    order: Order;
  };
  timestamp: string;
}
```

#### Position Update
```typescript
{
  type: 'POSITION_UPDATE';
  data: {
    position: Position;
  };
  timestamp: string;
}
```

#### Alert
```typescript
{
  type: 'ALERT';
  data: {
    id: string;
    level: 'INFO' | 'WARNING' | 'ERROR';
    message: string;
  };
  timestamp: string;
}
```

#### Heartbeat
```typescript
{
  type: 'HEARTBEAT';
  data: {};
  timestamp: string;
}
```

## Response Format

All REST API responses follow this format:

### Success Response
```typescript
{
  success: true;
  data: T;
  timestamp: string;
}
```

### Error Response
```typescript
{
  success: false;
  error: {
    code: string;
    message: string;
  };
  timestamp: string;
}
```

## Error Handling

### HTTP Status Codes
- `200 OK` - Success
- `201 Created` - Resource created
- `400 Bad Request` - Invalid input
- `401 Unauthorized` - Authentication required
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `409 Conflict` - Resource conflict (e.g., order already filled)
- `429 Too Many Requests` - Rate limited
- `500 Internal Server Error` - Server error

### Frontend Error Handling
The API client (`src/lib/api.ts`) handles:
- Network errors with `NETWORK_ERROR` code
- Timeout errors with `TIMEOUT` code (default 10s)
- HTTP errors with appropriate status codes
- JSON parsing errors with descriptive messages

## Example Implementation

### Fetching Market Data
```typescript
import { useMarketData } from '@/hooks/useMarketData';

export function MyComponent() {
  const { quotes, isLoading, error } = useMarketData(['AAPL', 'GOOGL']);
  
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;
  
  return (
    <div>
      {quotes.map(quote => (
        <div key={quote.symbol}>{quote.symbol}: {quote.price}</div>
      ))}
    </div>
  );
}
```

### Placing an Order
```typescript
import { apiPost } from '@/lib/api';
import { Order } from '@/types';

async function placeOrder(order: OrderFormData) {
  try {
    const result = await apiPost<Order>('/orders', order);
    console.log('Order placed:', result);
  } catch (error) {
    console.error('Failed to place order:', error);
  }
}
```

### WebSocket Real-time Updates
```typescript
import { useWebSocket } from '@/hooks/useWebSocket';

export function MyComponent() {
  const { isConnected, subscribe } = useWebSocket();
  
  useEffect(() => {
    subscribe('prices:AAPL');
    return () => unsubscribe('prices:AAPL');
  }, []);
  
  if (!isConnected) return <div>Connecting...</div>;
  
  // Component will receive real-time updates via Zustand store
}
```

## Rate Limiting

Recommended rate limits:
- API requests: 100 requests/minute per user
- WebSocket messages: 10 messages/second per connection
- Backtest runs: 5 concurrent, 50/hour

## Security Considerations

1. **JWT Authentication**: Include valid JWT in all requests
2. **HTTPS/WSS**: Use secure protocols in production
3. **CORS**: Configure appropriate CORS headers
4. **Token Refresh**: Implement token refresh mechanism
5. **Input Validation**: Validate all user inputs on backend
6. **Rate Limiting**: Implement rate limiting to prevent abuse

## Testing with Mock Data

For development without backend, the frontend includes mock data:

```typescript
// src/app/dashboard/page.tsx
const mockEquityData = [
  { date: '2024-01-01', equity: 100000, benchmark: 100000 },
  // ...
];

const mockPriceData = [
  { time: '2024-01-01T09:00:00', open: 150, high: 152, low: 149, close: 151, volume: 1000000 },
  // ...
];
```

Replace these with real API calls once backend is available.

## Deployment Checklist

- [ ] Set `NEXT_PUBLIC_API_BASE_URL` to production API URL
- [ ] Set `NEXT_PUBLIC_WS_URL` to production WebSocket URL
- [ ] Ensure HTTPS is enabled (WSS for WebSocket)
- [ ] Configure CORS headers on backend
- [ ] Test JWT token handling
- [ ] Verify rate limiting is working
- [ ] Monitor WebSocket connections
- [ ] Set up error logging and monitoring
