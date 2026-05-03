# Market Data Service - Extension Guide

Guide for extending the Market Data Service with new adapters, publishers, and features.

## Adding a New Data Adapter

To add support for a new data source, create a new adapter by extending `BaseMarketDataAdapter`.

### Step 1: Create the Adapter

Create a new file `src/adapters/your_adapter.py`:

```python
from typing import List, Optional, AsyncIterator
from datetime import datetime
from src.adapters.base_adapter import BaseMarketDataAdapter
from src.utils.models import Quote, OHLCV
from src.utils.logger import get_logger

logger = get_logger(__name__)


class YourAdapter(BaseMarketDataAdapter):
    """Your custom market data adapter."""

    def __init__(self, api_key: str = "", timeout: int = 10):
        """Initialize your adapter."""
        self.api_key = api_key
        self.timeout = timeout
        logger.info("Initialized your adapter")

    async def get_quote(self, symbol: str) -> Quote:
        """Get current quote for a symbol."""
        # Implement quote retrieval
        quote = Quote(
            symbol=symbol,
            price=100.0,
            bid=99.99,
            ask=100.01,
            bid_size=10000,
            ask_size=10000,
            volume=1000000,
            timestamp=datetime.now(),
            previous_close=99.50,
        )
        return quote

    async def get_historical(
        self,
        symbol: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        interval: str = "1d",
        limit: Optional[int] = None,
    ) -> List[OHLCV]:
        """Get historical OHLCV data."""
        # Implement historical data retrieval
        candles = []
        return candles

    async def stream(self, symbols: List[str]) -> AsyncIterator[Quote]:
        """Stream quotes for multiple symbols."""
        # Implement streaming
        async for quote in self._stream_loop(symbols):
            yield quote

    async def _stream_loop(self, symbols: List[str]) -> AsyncIterator[Quote]:
        """Internal streaming loop."""
        import asyncio
        while True:
            for symbol in symbols:
                quote = await self.get_quote(symbol)
                yield quote
            await asyncio.sleep(1)

    async def close(self) -> None:
        """Close the adapter."""
        logger.info("Closed your adapter")
```

### Step 2: Update the Factory

Update `src/adapters/adapter_factory.py`:

```python
def create_adapter(mode: str, settings: "Settings") -> BaseMarketDataAdapter:
    mode = mode.lower().strip()

    # ... existing modes ...

    elif mode == "your_mode":
        logger.info("Creating your adapter")
        return YourAdapter(
            api_key=settings.your_api_key,
        )

    else:
        raise ValueError(f"Unsupported adapter mode: {mode}")
```

### Step 3: Update Settings

Add configuration to `src/config/settings.py`:

```python
# Your adapter configuration
your_api_key: str = Field(default="", description="Your API key")
your_base_url: str = Field(
    default="https://api.yourservice.com",
    description="Your service base URL"
)
```

### Step 4: Update Requirements

Add dependencies to `requirements.txt`:

```
your-package==1.0.0
```

### Step 5: Add Tests

Create `tests/test_your_adapter.py`:

```python
import pytest
from src.adapters.your_adapter import YourAdapter


@pytest.mark.asyncio
async def test_get_quote():
    """Test getting a quote."""
    adapter = YourAdapter(api_key="test-key")
    quote = await adapter.get_quote("AAPL")
    
    assert quote.symbol == "AAPL"
    assert quote.price > 0
    await adapter.close()
```

## Adding a New Publisher

To publish market data to a new destination, create a publisher class.

### Step 1: Create the Publisher

Create `src/publishers/your_publisher.py`:

```python
from src.utils.models import Quote
from src.utils.logger import get_logger

logger = get_logger(__name__)


class YourPublisher:
    """Publishes market data to your destination."""

    def __init__(self, endpoint: str):
        """Initialize publisher."""
        self.endpoint = endpoint
        self.event_count = 0
        logger.info("Initialized your publisher")

    async def connect(self) -> None:
        """Connect to destination."""
        logger.info("Connected to your destination")

    async def publish_quote(self, quote: Quote) -> None:
        """Publish a quote."""
        try:
            # Implement publishing logic
            message = quote.model_dump_json()
            # Send to your destination
            self.event_count += 1
        except Exception as e:
            logger.error(f"Error publishing: {e}")

    async def close(self) -> None:
        """Close publisher."""
        logger.info(f"Closed publisher, events: {self.event_count}")

    async def is_connected(self) -> bool:
        """Check connection status."""
        return True
```

### Step 2: Integrate into Main

Update `src/main.py` lifespan context manager:

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    global your_publisher
    
    # ... existing initialization ...
    
    # Initialize your publisher
    try:
        your_publisher = YourPublisher(
            endpoint=settings.your_endpoint
        )
        await your_publisher.connect()
    except Exception as e:
        logger.warning(f"Your publisher failed: {e}")
        your_publisher = None
    
    yield
    
    # ... shutdown ...
    
    if your_publisher:
        await your_publisher.close()
```

### Step 3: Update Streaming

In the `start_streaming()` function, add:

```python
if your_publisher:
    try:
        await your_publisher.publish_quote(quote)
    except Exception as e:
        logger.debug(f"Your publisher failed: {e}")
```

## Adding New API Endpoints

### Example: Get Top Movers

Add to `src/main.py`:

```python
from typing import List

class TopMover(BaseModel):
    """Stock that has moved significantly."""
    symbol: str
    price_change_percent: float
    price: float


@app.get("/movers/top", response_model=List[TopMover])
async def get_top_movers(limit: int = Query(10, description="Number of movers")):
    """Get top moving stocks."""
    if not redis_publisher:
        raise HTTPException(status_code=503, detail="Redis not available")
    
    try:
        quotes = await redis_publisher.get_all_latest_quotes()
        
        movers = []
        for quote_data in quotes.values():
            if "change_percent" in quote_data:
                movers.append(TopMover(
                    symbol=quote_data["symbol"],
                    price_change_percent=quote_data["change_percent"],
                    price=quote_data["price"],
                ))
        
        # Sort by absolute change
        movers.sort(
            key=lambda x: abs(x.price_change_percent),
            reverse=True
        )
        
        return movers[:limit]
    
    except Exception as e:
        logger.error(f"Error getting movers: {e}")
        raise HTTPException(status_code=500, detail="Failed to get movers")
```

## Adding Configuration Options

### Step 1: Add to Settings

In `src/config/settings.py`:

```python
your_setting: str = Field(
    default="default_value",
    description="Description of your setting"
)
your_flag: bool = Field(
    default=False,
    description="Enable/disable feature"
)
```

### Step 2: Add to .env.example

```
YOUR_SETTING=default_value
YOUR_FLAG=true
```

### Step 3: Use in Code

```python
if settings.your_flag:
    # Do something
    pass
```

## Advanced: Custom Market Data Models

Add new models to `src/utils/models.py`:

```python
from pydantic import BaseModel, Field

class TradeData(BaseModel):
    """Individual trade data."""
    
    symbol: str = Field(description="Stock symbol")
    price: float = Field(description="Trade price")
    size: int = Field(description="Trade size")
    timestamp: datetime = Field(description="Trade timestamp")
    exchange: str = Field(description="Execution exchange")
```

## Testing Extensions

### Unit Tests

```python
import pytest

@pytest.mark.asyncio
async def test_your_feature():
    """Test your feature."""
    # Setup
    adapter = YourAdapter()
    
    # Test
    result = await adapter.your_method()
    
    # Assert
    assert result is not None
    
    # Cleanup
    await adapter.close()
```

### Integration Tests

```python
import pytest
from fastapi.testclient import TestClient
from src.main import app

def test_new_endpoint():
    """Test new API endpoint."""
    client = TestClient(app)
    response = client.get("/new-endpoint")
    
    assert response.status_code == 200
    assert "data" in response.json()
```

## Performance Considerations

### Async Pattern

Always use async/await:

```python
# Good
async def my_function():
    result = await some_async_operation()
    return result

# Bad - blocks event loop
def my_function():
    result = blocking_operation()  # Don't do this!
    return result
```

### Streaming Large Data

For large result sets, use generators/async iterators:

```python
async def stream_large_dataset(symbol: str) -> AsyncIterator[OHLCV]:
    """Stream data instead of loading all at once."""
    async for candle in self._generate_candles(symbol):
        yield candle
```

### Batching Operations

For publishing, use batching to reduce overhead:

```python
messages = []
async for quote in adapter.stream(symbols):
    messages.append(quote)
    if len(messages) >= 100:
        await publisher.publish_batch(messages)
        messages = []
```

## Deployment Considerations

### Docker Multi-Stage Build

If adding dependencies, update Dockerfile:

```dockerfile
FROM python:3.11-slim as builder
# ... builder stage ...

FROM python:3.11-slim
# ... runtime stage ...
```

### Environment Variables

Always externalize configuration:

```python
setting = os.getenv("MY_SETTING", "default")
```

### Monitoring

Add logging for new features:

```python
logger.info(
    "Feature executed",
    extra={
        "duration": elapsed_ms,
        "result_count": len(results),
    }
)
```

## Documentation

When adding features, document them:

1. **README.md** - Add to features section
2. **API.md** - Add endpoint documentation
3. **Code comments** - Document complex logic
4. **Type hints** - Use proper type hints
5. **Docstrings** - Add module/function docstrings

## Examples

See the existing code for examples:
- Mock adapter: `src/adapters/mock_adapter.py`
- Kafka publisher: `src/publishers/kafka_publisher.py`
- Tests: `tests/test_mock_adapter.py`

## Common Patterns

### Error Handling

```python
try:
    result = await operation()
except ValueError as e:
    logger.error(f"Validation error: {e}")
    raise
except Exception as e:
    logger.error(f"Unexpected error: {e}")
    raise
```

### Async Context Manager

```python
@asynccontextmanager
async def my_resource():
    resource = await connect()
    try:
        yield resource
    finally:
        await resource.close()

async with my_resource() as res:
    await res.do_something()
```

### Configuration Validation

```python
if not api_key:
    raise ValueError("API key is required for this feature")
```

## Support

For questions on extending the service, refer to:
- Code examples in src/
- Test examples in tests/
- API documentation in API.md
