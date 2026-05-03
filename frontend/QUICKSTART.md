# Quick Start Guide

Get the Finance Trading Hub frontend running in minutes.

## Prerequisites

- Node.js 18+ (LTS recommended)
- npm or yarn
- Git (optional)

## Installation

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Environment Setup

Copy the example environment file:

```bash
cp .env.example .env.local
```

Update `.env.local` with your backend URLs:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api
NEXT_PUBLIC_WS_URL=ws://localhost:3002
NEXT_PUBLIC_AUTH_TOKEN=your_jwt_token_here
```

### 3. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

The app will automatically reload when you save changes.

## Development Workflow

### Build for Production

```bash
npm run build
npm start
```

### Type Checking

```bash
npm run type-check
```

### Run with Mock Data

The dashboard comes with mock data, so you can explore the UI without a backend:

1. Start the dev server: `npm run dev`
2. Navigate to Dashboard: http://localhost:3000/dashboard
3. All mock data is in the page components

Once your backend is ready, update the components to use API calls instead.

## Docker Setup

### Build Docker Image

```bash
docker build -t finance-trading-hub:latest .
```

### Run Container

```bash
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_API_BASE_URL=http://api:3001/api \
  -e NEXT_PUBLIC_WS_URL=ws://api:3002 \
  finance-trading-hub:latest
```

### Docker Compose

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  frontend:
    build: ./frontend
    ports:
      - '3000:3000'
    environment:
      NEXT_PUBLIC_API_BASE_URL: http://api:3001/api
      NEXT_PUBLIC_WS_URL: ws://api:3002
    depends_on:
      - api

  api:
    image: your-api-image:latest
    ports:
      - '3001:3001'
      - '3002:3002'
    # ... other API configuration
```

Run with:

```bash
docker-compose up
```

## Project Structure Overview

```
frontend/
├── src/
│   ├── app/              # Next.js pages (dashboard, strategies, etc.)
│   ├── components/       # React components (layout, charts, trading)
│   ├── hooks/           # Custom React hooks (useWebSocket, useMarketData)
│   ├── lib/             # Utilities (api, websocket, utils)
│   ├── store/           # Zustand state management
│   ├── styles/          # Global CSS
│   └── types/           # TypeScript types
├── public/              # Static assets
├── package.json         # Dependencies
├── next.config.js       # Next.js config
├── tailwind.config.js   # Tailwind theme
└── tsconfig.json        # TypeScript config
```

## Key Files to Understand

### Pages
- `src/app/dashboard/page.tsx` - Main dashboard
- `src/app/portfolio/page.tsx` - Portfolio tracking
- `src/app/strategies/page.tsx` - Strategy management
- `src/app/backtesting/page.tsx` - Backtesting interface
- `src/app/settings/page.tsx` - Configuration

### Components
- `src/components/layout/Sidebar.tsx` - Navigation
- `src/components/layout/Header.tsx` - Top bar
- `src/components/charts/PriceChart.tsx` - Price visualization
- `src/components/trading/OrderForm.tsx` - Order entry

### State Management
- `src/store/index.ts` - All Zustand stores

### API & WebSocket
- `src/lib/api.ts` - REST API client
- `src/lib/websocket.ts` - WebSocket client
- `src/hooks/useWebSocket.ts` - WebSocket hook

## Common Tasks

### Add a New Page

1. Create folder: `src/app/my-page/`
2. Create file: `src/app/my-page/page.tsx`
3. Update sidebar in `src/components/layout/Sidebar.tsx`

### Add a New Component

1. Create file: `src/components/my-feature/MyComponent.tsx`
2. Add 'use client' directive if interactive
3. Export as named export
4. Use in pages

### Fetch Data from API

```typescript
import { apiGet } from '@/lib/api';
import { Quote } from '@/types';

const quotes = await apiGet<Quote[]>('/quotes');
```

### Subscribe to Real-time Data

```typescript
import { useWebSocket } from '@/hooks/useWebSocket';

export function MyComponent() {
  const { subscribe, unsubscribe } = useWebSocket();
  
  useEffect(() => {
    subscribe('prices:AAPL');
    return () => unsubscribe('prices:AAPL');
  }, []);
}
```

### Access Global State

```typescript
import { useMarketStore } from '@/store';

export function MyComponent() {
  const quotes = useMarketStore((state) => state.quotes);
}
```

## Styling

The app uses Tailwind CSS with custom trading theme:

```tsx
// Dark background (default)
<div className="bg-slate-900">

// Profit color (emerald)
<span className="text-emerald-400">+5%</span>

// Loss color (red)
<span className="text-red-400">-2%</span>

// Cards
<div className="card p-6">Content</div>

// Buttons
<button className="button-primary">Primary</button>
<button className="button-secondary">Secondary</button>
```

## Debugging

### Browser DevTools

1. Open Chrome DevTools (F12)
2. Console tab for error messages
3. Network tab for API calls
4. Application tab for localStorage

### React DevTools

Install Chrome extension: "React Developer Tools"

Inspect components and their state in real-time.

### WebSocket Debugging

Check browser console for WebSocket messages:

```typescript
// In src/lib/websocket.ts
console.log('Message received:', message);
```

## Environment Variables

Create `.env.local`:

```env
# API Configuration
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api
NEXT_PUBLIC_WS_URL=ws://localhost:3002

# Auth
NEXT_PUBLIC_AUTH_TOKEN=your_jwt_token

# Environment
NEXT_PUBLIC_ENV=development
```

## Troubleshooting

### Port Already in Use

```bash
# Find and kill process on port 3000
lsof -i :3000
kill -9 <PID>
```

### Dependencies Issues

```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Build Errors

```bash
# Check TypeScript errors
npm run type-check

# Clear build cache
rm -rf .next
npm run build
```

### WebSocket Connection Failed

1. Verify `NEXT_PUBLIC_WS_URL` is correct
2. Check backend WebSocket server is running
3. Ensure no CORS/SSL issues
4. Check browser console for errors

## Next Steps

1. Set up your backend API
2. Update API endpoints in components
3. Configure authentication (JWT tokens)
4. Test WebSocket real-time updates
5. Customize theme colors in `tailwind.config.js`
6. Add your trading strategies
7. Deploy to production

## Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [TailwindCSS](https://tailwindcss.com)
- [Recharts](https://recharts.org)
- [TypeScript](https://www.typescriptlang.org)

## Support

For issues or questions:

1. Check the README.md for detailed documentation
2. Review API_INTEGRATION.md for backend setup
3. Check browser console for error messages
4. Verify backend is running and accessible

## Building for Production

```bash
# Build the application
npm run build

# Start production server
npm start

# Or use Docker
docker build -t finance-trading-hub:latest .
docker run -p 3000:3000 finance-trading-hub:latest
```

Happy trading! 📈
