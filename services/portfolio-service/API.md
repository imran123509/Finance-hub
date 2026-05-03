# Portfolio Service API Documentation

## Base URL
```
http://localhost:3002/api/portfolio
```

## Authentication
Currently no authentication required. In production, implement JWT or OAuth2.

---

## Portfolio Endpoints

### Get Current Portfolio Summary
**GET** `/:userId`

Returns the current portfolio holdings and aggregate metrics.

**Parameters:**
- `userId` (path, required): User UUID

**Response:**
```json
{
  "success": true,
  "data": {
    "holdings": [
      {
        "id": "uuid",
        "user_id": "uuid",
        "symbol": "AAPL",
        "quantity": 100,
        "avg_cost": 150.25,
        "current_price": 155.50,
        "unrealized_pnl": 525,
        "updated_at": "2024-04-09T10:30:00Z",
        "created_at": "2024-04-01T08:00:00Z"
      }
    ],
    "metrics": {
      "totalValue": 15550,
      "totalPnL": 850.50,
      "unrealizedPnL": 525,
      "realizedPnL": 325.50,
      "totalReturn": 8.50,
      "highWaterMark": 16000,
      "maxDrawdown": -2.81,
      "holdingCount": 1
    },
    "timestamp": "2024-04-09T10:30:00Z"
  }
}
```

---

### Get PnL Breakdown
**GET** `/:userId/pnl`

Returns profit/loss breakdown by specified period.

**Parameters:**
- `userId` (path, required): User UUID
- `period` (query, optional): `daily` | `weekly` | `monthly` (default: `daily`)

**Response:**
```json
{
  "success": true,
  "data": {
    "period": "daily",
    "breakdown": [
      {
        "period": "2024-04-09",
        "realized_pnl": 250.50
      },
      {
        "period": "2024-04-08",
        "realized_pnl": -75.25
      }
    ]
  }
}
```

---

### Get Portfolio History
**GET** `/:userId/history`

Returns historical portfolio snapshots.

**Parameters:**
- `userId` (path, required): User UUID
- `limit` (query, optional): Max records to return (default: 365)
- `offset` (query, optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": {
    "snapshots": [
      {
        "id": "uuid",
        "user_id": "uuid",
        "total_value": 15550,
        "cash": 5000,
        "invested": 10550,
        "total_pnl": 850.50,
        "total_return": 0.085,
        "snapshot_date": "2024-04-09",
        "created_at": "2024-04-09T00:00:00Z"
      }
    ],
    "total": 30,
    "limit": 365,
    "offset": 0
  }
}
```

---

### Get Transaction History
**GET** `/:userId/transactions`

Returns user's trade history with pagination.

**Parameters:**
- `userId` (path, required): User UUID
- `limit` (query, optional): Records per page (default: 100)
- `offset` (query, optional): Pagination offset (default: 0)
- `symbol` (query, optional): Filter by symbol

**Response:**
```json
{
  "success": true,
  "data": {
    "transactions": [
      {
        "id": "uuid",
        "user_id": "uuid",
        "symbol": "AAPL",
        "side": "BUY",
        "quantity": 100,
        "price": 150.25,
        "fees": 10,
        "realized_pnl": null,
        "strategy_id": "strategy-123",
        "created_at": "2024-04-01T08:00:00Z",
        "updated_at": "2024-04-01T08:00:00Z"
      }
    ],
    "total": 50,
    "limit": 100,
    "offset": 0
  }
}
```

---

## Risk Analysis Endpoints

### Get Comprehensive Risk Metrics
**GET** `/:userId/risk`

Returns all risk metrics including concentration, sector exposure, beta, VaR, and drawdown.

**Parameters:**
- `userId` (path, required): User UUID
- Body (optional): `{ "marketReturns": [...], "sectorMap": {...} }`

**Response:**
```json
{
  "success": true,
  "data": {
    "concentration": {
      "maxConcentration": 35.5,
      "concentrationByHolding": [
        {
          "symbol": "AAPL",
          "concentration": 35.5,
          "value": 5525
        }
      ],
      "riskLevel": "medium",
      "violatesThreshold": false,
      "threshold": 25
    },
    "sector": {
      "byHolding": [
        {
          "symbol": "AAPL",
          "sector": "Technology",
          "value": 5525,
          "percentage": 35.5
        }
      ],
      "bySector": [
        {
          "sector": "Technology",
          "percentage": 35.5
        }
      ]
    },
    "beta": {
      "beta": 1.15,
      "r2": 0.8234,
      "significantDataPoints": true,
      "dataPoints": 252
    },
    "var": {
      "var95": {
        "var": 2340.50,
        "varPercentage": 15.04,
        "confidenceLevel": 0.95,
        "dataPoints": 252,
        "sufficientData": true
      },
      "var99": {
        "var": 3100.75,
        "varPercentage": 19.93,
        "confidenceLevel": 0.99,
        "dataPoints": 252,
        "sufficientData": true
      }
    },
    "drawdown": {
      "maxDrawdown": 0.2134,
      "maxDrawdownPercentage": 21.34,
      "peakValue": 15500,
      "troughValue": 12183
    },
    "riskScore": 42.5,
    "lastUpdated": "2024-04-09T10:30:00Z"
  }
}
```

**Risk Score Breakdown:**
- 0-20: Low risk
- 21-40: Medium risk
- 41-60: High risk
- 61-100: Critical risk

---

### Get Concentration Risk
**GET** `/:userId/concentration`

Detailed concentration risk analysis.

**Response:**
```json
{
  "success": true,
  "data": {
    "maxConcentration": 35.5,
    "concentrationByHolding": [
      {
        "symbol": "AAPL",
        "concentration": 35.5,
        "value": 5525
      },
      {
        "symbol": "MSFT",
        "concentration": 22.3,
        "value": 3465
      }
    ],
    "riskLevel": "medium",
    "violatesThreshold": false,
    "threshold": 25
  }
}
```

---

### Get Sector Exposure
**GET** `/:userId/sector`

Sector-level portfolio exposure analysis.

**Body (optional):**
```json
{
  "sectorMap": {
    "AAPL": "Technology",
    "JPM": "Financials",
    "XOM": "Energy"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "byHolding": [
      {
        "symbol": "AAPL",
        "sector": "Technology",
        "value": 5525,
        "percentage": 35.5
      }
    ],
    "bySector": [
      {
        "sector": "Technology",
        "percentage": 70.5
      },
      {
        "sector": "Financials",
        "percentage": 20.3
      }
    ]
  }
}
```

---

### Get Maximum Drawdown
**GET** `/:userId/drawdown`

Maximum drawdown analysis with peak and trough values.

**Parameters:**
- `userId` (path, required): User UUID
- `days` (query, optional): Historical period in days (default: 252)

**Response:**
```json
{
  "success": true,
  "data": {
    "maxDrawdown": 0.2134,
    "maxDrawdownPercentage": 21.34,
    "peakValue": 15500,
    "troughValue": 12183
  }
}
```

---

## Performance Analytics Endpoints

### Get Performance Analytics
**GET** `/:userId/analytics`

Comprehensive performance metrics including returns, risk-adjusted ratios, and trade statistics.

**Response:**
```json
{
  "success": true,
  "data": {
    "returns": {
      "totalReturn": 8.50,
      "annualizedReturn": 12.45
    },
    "riskAdjustedMetrics": {
      "sharpe": {
        "sharpeRatio": 1.45,
        "annualizedReturn": 12.45,
        "annualizedVolatility": 8.59,
        "dataPoints": 252,
        "sufficientData": true
      },
      "sortino": {
        "sortinoRatio": 2.15,
        "annualizedReturn": 12.45,
        "downsideDeviation": 5.79,
        "dataPoints": 252,
        "sufficientData": true
      }
    },
    "tradeMetrics": {
      "totalTrades": 45,
      "winningTrades": 30,
      "losingTrades": 15,
      "winRate": 66.67,
      "avgWin": 250.75,
      "avgLoss": -125.50,
      "profitFactor": 1.98,
      "totalRealizedPnL": 5275.50
    },
    "topTrades": {
      "best": [
        {
          "id": "uuid",
          "symbol": "TSLA",
          "side": "BUY",
          "quantity": 50,
          "price": 200,
          "realizedPnL": 5000,
          "pnlPercentage": "50.00",
          "date": "2024-04-05T10:00:00Z"
        }
      ],
      "worst": [
        {
          "id": "uuid",
          "symbol": "AMZN",
          "side": "BUY",
          "quantity": 30,
          "price": 180,
          "realizedPnL": -1500,
          "pnlPercentage": "-27.78",
          "date": "2024-03-28T14:30:00Z"
        }
      ]
    },
    "lastUpdated": "2024-04-09T10:30:00Z"
  }
}
```

---

## Price Updates

### Update Holding Prices
**POST** `/:userId/prices`

Updates current prices for holdings and recalculates unrealized PnL.

**Parameters:**
- `userId` (path, required): User UUID

**Body:**
```json
{
  "priceMap": {
    "AAPL": 155.50,
    "MSFT": 320.00,
    "GOOGL": 140.25
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "holdings": [
      {
        "symbol": "AAPL",
        "quantity": 100,
        "current_price": 155.50,
        "unrealized_pnl": 525,
        "updated_at": "2024-04-09T10:30:00Z"
      }
    ],
    "totalValue": 15550,
    "unrealizedPnL": 525
  }
}
```

---

## Error Responses

All errors follow this format:

```json
{
  "success": false,
  "error": "Error message"
}
```

**Common Status Codes:**
- 200: Success
- 400: Bad request
- 404: Not found
- 500: Server error

---

## Rate Limiting

Currently not implemented. For production, implement rate limiting (e.g., 100 requests/minute per user).

---

## Data Types

### Holdings Object
```typescript
{
  id: string (UUID)
  user_id: string (UUID)
  symbol: string (10 chars)
  quantity: decimal
  avg_cost: decimal
  current_price: decimal
  unrealized_pnl: decimal
  updated_at: ISO 8601 timestamp
  created_at: ISO 8601 timestamp
}
```

### Transaction Object
```typescript
{
  id: string (UUID)
  user_id: string (UUID)
  symbol: string (10 chars)
  side: "BUY" | "SELL"
  quantity: decimal
  price: decimal
  fees: decimal
  realized_pnl: decimal | null
  strategy_id: string | null
  created_at: ISO 8601 timestamp
  updated_at: ISO 8601 timestamp
}
```

### Snapshot Object
```typescript
{
  id: string (UUID)
  user_id: string (UUID)
  total_value: decimal
  cash: decimal
  invested: decimal
  total_pnl: decimal
  total_return: decimal
  snapshot_date: ISO 8601 date
  created_at: ISO 8601 timestamp
}
```

---

## Example Usage

### Python Client
```python
import requests

BASE_URL = "http://localhost:3002/api/portfolio"
USER_ID = "user-uuid"

# Get portfolio summary
response = requests.get(f"{BASE_URL}/{USER_ID}")
portfolio = response.json()

# Update prices
prices = {"priceMap": {"AAPL": 155.50, "MSFT": 320.00}}
response = requests.post(f"{BASE_URL}/{USER_ID}/prices", json=prices)

# Get risk metrics
response = requests.get(f"{BASE_URL}/{USER_ID}/risk")
risk = response.json()
```

### JavaScript Client
```javascript
const BASE_URL = 'http://localhost:3002/api/portfolio';
const USER_ID = 'user-uuid';

// Get portfolio summary
const portfolio = await fetch(`${BASE_URL}/${USER_ID}`).then(r => r.json());

// Get risk metrics
const risk = await fetch(`${BASE_URL}/${USER_ID}/risk`).then(r => r.json());

// Update prices
const prices = {
  priceMap: {
    AAPL: 155.50,
    MSFT: 320.00
  }
};
const result = await fetch(`${BASE_URL}/${USER_ID}/prices`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(prices)
}).then(r => r.json());
```
