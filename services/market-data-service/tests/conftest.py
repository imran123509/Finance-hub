"""Pytest configuration and fixtures."""

import pytest
import asyncio
from src.config.settings import Settings


@pytest.fixture(scope="session")
def event_loop():
    """Create an event loop for async tests."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture
def settings():
    """Create test settings fixture."""
    return Settings(
        environment="test",
        mode="mock",
        log_level="DEBUG",
        streaming_interval=0.1,
    )


@pytest.fixture
def mock_symbols():
    """Get mock symbols for testing."""
    return ["AAPL", "GOOGL", "MSFT"]
