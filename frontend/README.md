# Finance Trading Hub - Frontend

A professional, hedge-fund-grade trading dashboard built with Next.js 14, React 18, TailwindCSS, and Recharts.

## Features

- **Real-time Market Data**: Live price updates via WebSocket with automatic reconnection
- **Portfolio Management**: Track holdings, positions, and performance metrics
- **Trading Dashboard**: Place orders, view order book, and trade history
- **Strategy Management**: Deploy, monitor, and manage trading strategies
- **Backtesting**: Test strategies against historical data
- **Advanced Charts**: Real-time candlestick charts, equity curves, and P&L analysis
- **Dark Theme**: Professional Bloomberg-style dark UI
- **Responsive Design**: Mobile-friendly interface with responsive grid layouts
- **Type-Safe**: Full TypeScript support with comprehensive types

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **UI Library**: React 18
- **Styling**: TailwindCSS 3
- **State Management**: Zustand
- **Data Fetching**: SWR
- **Real-time**: Socket.io Client
- **Charts**: Recharts
- **Icons**: Lucide React
- **Forms**: Native HTML5
- **Type Safety**: TypeScript 5
- **UI Components**: Radix UI (primitives)

## Project Structure

```
src/
├── app/                          # App Router pages
│   ├── layout.tsx               # Root layout
│   ├── page.tsx                 # Home redirect
│   ├── dashboard/               # Dashboard page
│   ├── strategies/              # Strategies management
│   ├── portfolio/               # Portfolio tracking
│   ├── backtesting/             # Backtesting interface
│   └── settings/                # User settings
├── components/
│   ├── common/                  # Reusable UI components
│   │   ├── StatsCard.tsx
│   │   ├── Badge.tsx
│   │   ├── DataTable.tsx
│   │   └── LoadingSpinner.tsx
│   ├── layout/                  # Layout components
│   │   ├── Sidebar.tsx
│   │   ├── Header.tsx
│   │   └── AppShell.tsx
│   ├── charts/                  # Chart components
│   │   ├── PriceChart.tsx
│   │   ├── EquityChart.tsx
│   │   └── PnLChart.tsx
│   └── trading/                 # Trading components
│       ├── OrderForm.tsx
│       ├── OrderBook.tsx
│       └── TradeHistory.tsx
├── hooks/                       # Custom React hooks
│   ├── useWebSocket.ts
│   └── useMarketData.ts
├── lib/
│   ├── api.ts                  # API client with fetch wrapper
│   ├── websocket.ts            # WebSocket client
│   └── utils.ts                # Utility functions
├── store/                       # Zustand stores
│   └── index.ts                # Global state management
├── styles/
│   └── globals.css             # Global styles
└── types/
    └── index.ts                # TypeScript type definitions
```

## Installation

```bash
# Install dependencies
npm install

# Create .env.local file
cp .env.example .env.local

# Update environment variables
# NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api
# NEXT_PUBLIC_WS_URL=ws://localhost:3002
```

## Development

```bash
# Start development server
npm run dev

# Open browser to http://localhost:3000
```

## Build & Production

```bash
# Build for production
npm run build

# Start production server
npm start

# Type checking
npm run type-check
```

## Docker

```bash
# Build Docker image
docker build -t finance-trading-hub:latest .

# Run container
docker run -p 3000:3000 -e NEXT_PUBLIC_API_BASE_URL=http://api:3001/api finance-trading-hub:latest
```

## Key Components

### Dashboard
- Real-time portfolio metrics
- Top movers widget
- Price charts with volume
- Order book and trade history
- Alert notifications

### Portfolio
- Holdings table with P&L
- Equity curve chart
- Daily P&L chart
- Transaction history
- Risk metrics

### Strategies
- List and manage strategies
- Performance metrics
- Status indicators
- Quick actions (start/stop/delete)

### Backtesting
- Configuration form
- Results visualization
- Trade list
- Comparison tools

### Settings
- API configuration
- Trading mode (Paper/Live)
- Risk parameters
- Notification preferences
- UI theme selection

## API Integration

The frontend communicates with backend services via:

- **REST API**: For CRUD operations (quotes, orders, positions, strategies, backtests)
- **WebSocket**: For real-time market data, order updates, and alerts

### Required Endpoints

```
GET  /api/quotes[?symbols=...]
GET  /api/quotes/:symbol
GET  /api/prices/:symbol[?timeframe=...&limit=...]
GET  /api/portfolio
GET  /api/orders
POST /api/orders
PATCH /api/orders/:orderId
GET  /api/positions
GET  /api/strategies
POST /api/strategies
PATCH /api/strategies/:id
GET  /api/backtests
POST /api/backtests/run
```

## WebSocket Events

```typescript
// Subscribe to updates
ws.send({ type: 'SUBSCRIBE', channel: 'prices:AAPL' })

// Receive updates
{
  type: 'PRICE_UPDATE',
  data: { symbol: 'AAPL', quote: {...} },
  timestamp: '2024-01-01T00:00:00Z'
}

{
  type: 'ORDER_UPDATE',
  data: { order: {...} },
  timestamp: '2024-01-01T00:00:00Z'
}

{
  type: 'ALERT',
  data: { id: '...', level: 'WARNING', message: '...' },
  timestamp: '2024-01-01T00:00:00Z'
}
```

## State Management (Zustand)

Global stores for:
- `useMarketStore`: Market quotes and data
- `usePortfolioStore`: Holdings, orders, positions
- `useStrategyStore`: Available strategies
- `useAlertStore`: Notifications
- `useWebSocketStore`: Connection state
- `useBacktestStore`: Backtest results
- `useAppStore`: App-level settings (theme, sidebar)

## Styling

- **Dark Theme**: Default slate/zinc color scheme (professional Bloomberg terminal style)
- **Profit/Loss**: Emerald (#10b981) for gains, Red (#ef4444) for losses
- **Interactive**: Smooth transitions, hover states, focus states
- **Responsive**: Mobile-first design with Tailwind breakpoints
- **Custom Utilities**: Global CSS classes for trading-specific elements

## Performance Optimizations

- Code splitting with dynamic imports
- Image optimization with Next.js Image
- SWR for intelligent data fetching and caching
- WebSocket for efficient real-time updates
- Memoization of expensive computations
- Optimized Recharts rendering

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## Security

- JWT token-based authentication
- Secure WebSocket connections (WSS)
- CSRF protection via Recharts
- XSS protection via React
- Environment variables for sensitive config
- No sensitive data in localStorage

## Development Guidelines

### Adding a New Page
1. Create folder in `src/app/[page-name]/`
2. Add `page.tsx` component
3. Update sidebar navigation in `Sidebar.tsx`
4. Use AppShell for consistent layout

### Adding a New Component
1. Create in appropriate `src/components/` folder
2. Use 'use client' directive for interactive components
3. Export as named export
4. Add TypeScript types
5. Use utility functions from `lib/utils.ts`

### Adding a New Hook
1. Create in `src/hooks/` folder
2. Prefix with `use`
3. Handle cleanup in useEffect
4. Document parameters and return values

### Adding Store State
1. Add to appropriate Zustand store in `src/store/index.ts`
2. Use actions for state mutations
3. Keep selectors simple and specific
4. Use in components with `const state = useStore(selector => selector.state)`

## Troubleshooting

### WebSocket Connection Issues
- Check `NEXT_PUBLIC_WS_URL` environment variable
- Verify backend WebSocket server is running
- Check browser console for connection errors
- Look for CORS/HTTPS mismatch (WSS required for HTTPS)

### API Errors
- Verify `NEXT_PUBLIC_API_BASE_URL` is correct
- Check authentication token is set
- Review browser Network tab for failed requests
- Check backend service logs

### Build Issues
- Clear `.next` folder: `rm -rf .next`
- Clear node_modules: `rm -rf node_modules && npm install`
- Check TypeScript errors: `npm run type-check`

## Contributing

1. Follow TypeScript strict mode
2. Use meaningful component names
3. Add proper error handling
4. Keep components focused and small
5. Document complex logic
6. Use utility functions for common tasks

## License

Proprietary - Finance Trading Hub

## Support

For issues or questions, contact the development team.
