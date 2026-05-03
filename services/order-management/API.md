# Order Management System - API Documentation

## Base URL
```
http://localhost:3001
```

## Health Check
```
GET /health
```

Returns service health status.

**Response:**
```json
{
  "status": "healthy",
  "service": "order-management",
  "timestamp": "2026-04-09T12:00:00.000Z"
}
```

---

## Orders Endpoints

### Place New Order
```
POST /orders
```

Place a new trading order.

**Request Body:**
```json
{
  "userId": "user123",
  "symbol": "AAPL",
  "side": "BUY",
  "type": "MARKET",
  "quantity": 100,
  "price": 150.50,
  "strategyId": "strategy_001"
}
```

**Parameters:**
- `userId` (string, required): User identifier
- `symbol` (string, required): Trading symbol (e.g., AAPL, BTC)
- `side` (string, required): BUY or SELL
- `type` (string, required): MARKET, LIMIT, or STOP_LOSS
- `quantity` (number, required): Order quantity
- `price` (number, optional): Required for LIMIT and STOP_LOSS orders
- `strategyId` (string, optional): Strategy identifier

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "user_id": "user123",
    "symbol": "AAPL",
    "side": "BUY",
    "type": "MARKET",
    "quantity": "100",
    "price": "150.50",
    "filled_quantity": "0",
    "avg_fill_price": null,
    "status": "SUBMITTED",
    "strategy_id": "strategy_001",
    "created_at": "2026-04-09T12:00:00.000Z",
    "updated_at": "2026-04-09T12:00:00.000Z"
  }
}
```

**Error Response (400):**
```json
{
  "error": "Missing required fields",
  "required": ["userId", "symbol", "side", "type", "quantity"]
}
```

---

### List Orders
```
GET /orders?userId=user123&status=FILLED&symbol=AAPL&limit=50&offset=0
```

List user's orders with optional filters.

**Query Parameters:**
- `userId` (string, required): User identifier
- `status` (string, optional): PENDING, SUBMITTED, PARTIALLY_FILLED, FILLED, CANCELLED, REJECTED, EXPIRED
- `symbol` (string, optional): Filter by symbol
- `startDate` (ISO string, optional): Filter by creation date (start)
- `endDate` (ISO string, optional): Filter by creation date (end)
- `limit` (number, optional, default: 50, max: 200): Results per page
- `offset` (number, optional, default: 0): Page offset
- `sortBy` (string, optional, default: created_at): Sort field
- `sortOrder` (string, optional, default: DESC): ASC or DESC

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "user_id": "user123",
      "symbol": "AAPL",
      "side": "BUY",
      "type": "MARKET",
      "quantity": "100",
      "filled_quantity": "100",
      "avg_fill_price": "150.25",
      "status": "FILLED",
      "created_at": "2026-04-09T12:00:00.000Z"
    }
  ],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "count": 1
  }
}
```

---

### Get Single Order
```
GET /orders/:id
```

Get order details with all fills.

**Parameters:**
- `id` (string, required): Order UUID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "user_id": "user123",
    "symbol": "AAPL",
    "side": "BUY",
    "type": "MARKET",
    "quantity": "100",
    "price": "150.50",
    "filled_quantity": "100",
    "avg_fill_price": "150.25",
    "status": "FILLED",
    "strategy_id": "strategy_001",
    "created_at": "2026-04-09T12:00:00.000Z",
    "updated_at": "2026-04-09T12:00:05.000Z",
    "fills": [
      {
        "id": "660e8400-e29b-41d4-a716-446655440001",
        "order_id": "550e8400-e29b-41d4-a716-446655440000",
        "quantity": "50",
        "price": "150.20",
        "total_value": "7510.00",
        "execution_timestamp": "2026-04-09T12:00:02.000Z"
      },
      {
        "id": "660e8400-e29b-41d4-a716-446655440002",
        "order_id": "550e8400-e29b-41d4-a716-446655440000",
        "quantity": "50",
        "price": "150.30",
        "total_value": "7515.00",
        "execution_timestamp": "2026-04-09T12:00:03.000Z"
      }
    ]
  }
}
```

---

### Get Active Orders
```
GET /orders/active?userId=user123
```

Get user's active orders (not filled or cancelled).

**Query Parameters:**
- `userId` (string, required): User identifier

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "user_id": "user123",
      "symbol": "AAPL",
      "side": "BUY",
      "status": "PARTIALLY_FILLED",
      "filled_quantity": "50",
      "quantity": "100"
    }
  ],
  "count": 1
}
```

---

### Get Order History
```
GET /orders/history?userId=user123&limit=100&offset=0
```

Get complete order history with pagination.

**Query Parameters:**
- `userId` (string, required): User identifier
- `limit` (number, optional, default: 100, max: 500)
- `offset` (number, optional, default: 0)

**Response:** Same format as List Orders

---

### Get Order Statistics
```
GET /orders/stats?userId=user123
```

Get order statistics for a user.

**Query Parameters:**
- `userId` (string, required): User identifier

**Response:**
```json
{
  "success": true,
  "data": {
    "totalOrders": 15,
    "byStatus": {
      "FILLED": 10,
      "CANCELLED": 3,
      "PENDING": 2
    },
    "bySymbol": {
      "AAPL": 5,
      "GOOGL": 4,
      "MSFT": 6
    },
    "totalValuePlaced": 1000000,
    "totalValueFilled": 998500
  }
}
```

---

### Cancel Order
```
DELETE /orders/:id
```

Cancel an open order.

**Parameters:**
- `id` (string, required): Order UUID

**Request Body:**
```json
{
  "userId": "user123",
  "reason": "Changed market opinion"
}
```

**Parameters:**
- `userId` (string, required): User identifier (for authorization)
- `reason` (string, optional): Cancellation reason

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "user_id": "user123",
    "symbol": "AAPL",
    "side": "BUY",
    "status": "CANCELLED",
    "error_message": "Changed market opinion",
    "updated_at": "2026-04-09T12:00:10.000Z"
  }
}
```

**Error Response (400):**
```json
{
  "error": "Cannot cancel order in FILLED status"
}
```

---

### Get Market Data
```
GET /orders/market-data/:symbol
```

Get simulated market data for a symbol.

**Parameters:**
- `symbol` (string, required): Trading symbol

**Response:**
```json
{
  "success": true,
  "data": {
    "symbol": "AAPL",
    "bid": "150.20",
    "ask": "150.30",
    "last": "150.25",
    "spread": "0.10",
    "timestamp": "2026-04-09T12:00:00.000Z"
  }
}
```

---

### Execute Order Queue (Manual)
```
POST /orders/execute-queue
```

Manually trigger order queue processing (for testing).

**Response:**
```json
{
  "success": true,
  "data": {
    "processed": 5,
    "successful": 4,
    "failed": 1
  }
}
```

---

### Test Fill Order (Development)
```
POST /orders/test/fill
```

Manually fill an order (test endpoint).

**Request Body:**
```json
{
  "orderId": "550e8400-e29b-41d4-a716-446655440000",
  "quantity": 50,
  "price": 150.25
}
```

**Response:** Updated order object

---

## Order Statuses

| Status | Description |
|--------|-------------|
| PENDING | Order created but not yet submitted |
| SUBMITTED | Order submitted to execution system |
| PARTIALLY_FILLED | Part of order quantity has been filled |
| FILLED | Complete order quantity has been filled |
| CANCELLED | Order was cancelled by user or system |
| REJECTED | Order was rejected by risk management |
| EXPIRED | Order expired without filling |

---

## Error Codes

| Code | Meaning |
|------|---------|
| 400 | Bad Request - Invalid parameters or validation failure |
| 404 | Not Found - Resource not found |
| 500 | Internal Server Error - Server-side error |

---

## Examples

### Example 1: Place a BUY order
```bash
curl -X POST http://localhost:3001/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "trader_001",
    "symbol": "AAPL",
    "side": "BUY",
    "type": "MARKET",
    "quantity": 100
  }'
```

### Example 2: Place a LIMIT order
```bash
curl -X POST http://localhost:3001/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "trader_001",
    "symbol": "GOOGL",
    "side": "BUY",
    "type": "LIMIT",
    "quantity": 50,
    "price": 2800.00
  }'
```

### Example 3: List filled orders for a user
```bash
curl "http://localhost:3001/orders?userId=trader_001&status=FILLED&limit=10"
```

### Example 4: Cancel an order
```bash
curl -X DELETE http://localhost:3001/orders/550e8400-e29b-41d4-a716-446655440000 \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "trader_001",
    "reason": "Market reversal"
  }'
```

### Example 5: Get order statistics
```bash
curl "http://localhost:3001/orders/stats?userId=trader_001"
```
