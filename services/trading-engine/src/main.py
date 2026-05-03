"""
FastAPI Trading Engine Application
Production-grade async trading engine with REST API
"""

from fastapi import FastAPI, HTTPException, BackgroundTasks
from contextlib import asynccontextmanager
import asyncio
import logging

from src.config.settings import settings
from src.utils.logger import setup_logging, get_logger
from src.utils.models import (
    StrategyConfig,
    Signal,
    HealthStatus,
    PerformanceMetrics,
)
from src.execution.execution_engine import ExecutionEngine
from src.strategies.mean_reversion import MeanReversionStrategy
from src.strategies.momentum import MomentumStrategy
from src.strategies.arbitrage import StatisticalArbitrageStrategy
from datetime import datetime

logger = get_logger(__name__)

# Global execution engine
execution_engine: ExecutionEngine = None
execution_task: asyncio.Task = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """FastAPI lifespan context manager"""
    global execution_engine, execution_task

    # Setup logging
    setup_logging()

    # Initialize execution engine
    execution_engine = ExecutionEngine()
    await execution_engine.initialize()

    # Start execution engine
    execution_task = asyncio.create_task(execution_engine.start())

    logger.info("Trading Engine application started")

    yield

    # Cleanup
    await execution_engine.shutdown()
    if execution_task:
        execution_task.cancel()
        try:
            await execution_task
        except asyncio.CancelledError:
            pass

    logger.info("Trading Engine application shutdown")


app = FastAPI(
    title="Trading Engine",
    description="Production-grade async trading engine for hedge fund operations",
    version="1.0.0",
    lifespan=lifespan,
)


# ============================================================================
# Health & Status Endpoints
# ============================================================================


@app.get("/health", response_model=HealthStatus)
async def health_check():
    """Health check endpoint"""
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    health = await execution_engine.get_health_status()

    return HealthStatus(
        status=health["status"],
        timestamp=datetime.utcnow(),
        kafka_connected=health["kafka_connected"],
        redis_connected=health["redis_connected"],
        oms_reachable=health["oms_reachable"],
        message=f"Engine: {health['status']}",
    )


@app.get("/status")
async def get_status():
    """Get overall trading engine status"""
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    health = await execution_engine.get_health_status()
    stats = await execution_engine.strategy_manager.get_aggregate_stats()
    risk_status = execution_engine.risk_manager.get_risk_status(
        execution_engine._account_equity
    )

    return {
        "health": health,
        "statistics": stats,
        "risk_status": risk_status,
    }


# ============================================================================
# Strategy Deployment & Management
# ============================================================================


@app.post("/strategies/deploy")
async def deploy_strategy(config: StrategyConfig, background_tasks: BackgroundTasks):
    """
    Deploy and activate a trading strategy

    Args:
        config: Strategy configuration

    Returns:
        Deployment confirmation
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        strategy_type = config.strategy_type.lower()

        # Create strategy instance based on type
        if strategy_type == "mean_reversion":
            strategy = MeanReversionStrategy(
                strategy_id=config.strategy_id,
                symbols=config.symbols,
                lookback_period=config.parameters.get("lookback_period", 20),
                entry_threshold=config.parameters.get("entry_threshold", 2.0),
                exit_threshold=config.parameters.get("exit_threshold", 0.5),
            )

        elif strategy_type == "momentum":
            strategy = MomentumStrategy(
                strategy_id=config.strategy_id,
                symbols=config.symbols,
                rsi_period=config.parameters.get("rsi_period", 14),
                rsi_oversold=config.parameters.get("rsi_oversold", 30),
                rsi_overbought=config.parameters.get("rsi_overbought", 70),
                macd_fast=config.parameters.get("macd_fast", 12),
                macd_slow=config.parameters.get("macd_slow", 26),
                macd_signal=config.parameters.get("macd_signal", 9),
            )

        elif strategy_type == "statistical_arbitrage":
            strategy = StatisticalArbitrageStrategy(
                strategy_id=config.strategy_id,
                symbols=config.symbols,
                lookback_period=config.parameters.get("lookback_period", 60),
                entry_threshold=config.parameters.get("entry_threshold", 2.0),
                exit_threshold=config.parameters.get("exit_threshold", 0.5),
            )

        else:
            raise ValueError(f"Unknown strategy type: {strategy_type}")

        # Deploy strategy
        success = await execution_engine.strategy_manager.deploy_strategy(strategy)

        if not success:
            raise HTTPException(
                status_code=400,
                detail=f"Strategy {config.strategy_id} already deployed",
            )

        logger.info(f"Strategy {config.strategy_id} deployed successfully")

        return {
            "status": "deployed",
            "strategy_id": config.strategy_id,
            "type": config.strategy_type,
            "symbols": config.symbols,
            "message": f"Strategy {config.strategy_id} is now active",
        }

    except Exception as e:
        logger.error(f"Failed to deploy strategy: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/strategies/stop")
async def stop_strategy(strategy_id: str):
    """
    Stop and deactivate a trading strategy

    Args:
        strategy_id: Strategy identifier

    Returns:
        Stop confirmation
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        success = await execution_engine.strategy_manager.stop_strategy(strategy_id)

        if not success:
            raise HTTPException(
                status_code=404,
                detail=f"Strategy {strategy_id} not found",
            )

        logger.info(f"Strategy {strategy_id} stopped")

        return {
            "status": "stopped",
            "strategy_id": strategy_id,
            "message": f"Strategy {strategy_id} has been stopped",
        }

    except Exception as e:
        logger.error(f"Failed to stop strategy: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/strategies/active")
async def list_active_strategies():
    """
    Get list of active strategies

    Returns:
        List of active strategies
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        strategies = await execution_engine.strategy_manager.get_active_strategies()

        return {
            "active_strategies": len(strategies),
            "strategies": strategies,
        }

    except Exception as e:
        logger.error(f"Failed to list strategies: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/strategies/{strategy_id}")
async def get_strategy_status(strategy_id: str):
    """
    Get detailed status of a strategy

    Args:
        strategy_id: Strategy identifier

    Returns:
        Strategy status
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        status = await execution_engine.strategy_manager.get_strategy_status(strategy_id)

        if status is None:
            raise HTTPException(
                status_code=404,
                detail=f"Strategy {strategy_id} not found",
            )

        return status

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get strategy status: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/strategies/{strategy_id}/performance", response_model=PerformanceMetrics)
async def get_strategy_performance(strategy_id: str):
    """
    Get performance metrics for a strategy

    Args:
        strategy_id: Strategy identifier

    Returns:
        Performance metrics
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        performance = await execution_engine.strategy_manager.get_strategy_performance(
            strategy_id
        )

        if performance is None:
            raise HTTPException(
                status_code=404,
                detail=f"Strategy {strategy_id} not found",
            )

        return performance

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get performance: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================================
# Performance & Analytics Endpoints
# ============================================================================


@app.get("/performance/all")
async def get_all_performance():
    """
    Get performance metrics for all strategies

    Returns:
        Dictionary of performance metrics
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        performance = await execution_engine.strategy_manager.get_all_performance()

        return {
            "strategies": len(performance),
            "performance": performance,
        }

    except Exception as e:
        logger.error(f"Failed to get all performance: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/risk/status")
async def get_risk_status():
    """
    Get overall risk status

    Returns:
        Risk metrics
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        risk_status = execution_engine.risk_manager.get_risk_status(
            execution_engine._account_equity
        )

        return risk_status

    except Exception as e:
        logger.error(f"Failed to get risk status: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/positions")
async def get_all_positions():
    """
    Get all open positions

    Returns:
        List of open positions
    """
    global execution_engine

    if not execution_engine:
        raise HTTPException(status_code=503, detail="Engine not initialized")

    try:
        positions = execution_engine.risk_manager.position_tracker.get_all_positions()

        return {
            "total_positions": len(positions),
            "positions": [p.model_dump() for p in positions],
            "gross_exposure": execution_engine.risk_manager.position_tracker.get_gross_exposure(),
            "net_exposure": execution_engine.risk_manager.position_tracker.get_net_exposure(),
            "unrealized_pnl": execution_engine.risk_manager.position_tracker.get_total_unrealized_pnl(),
        }

    except Exception as e:
        logger.error(f"Failed to get positions: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================================
# Root Endpoint
# ============================================================================


@app.get("/")
async def root():
    """Root endpoint with API information"""
    return {
        "service": "Trading Engine",
        "version": "1.0.0",
        "description": "Production-grade async trading engine for hedge fund operations",
        "endpoints": {
            "health": "/health",
            "status": "/status",
            "strategies": {
                "deploy": "POST /strategies/deploy",
                "stop": "POST /strategies/stop",
                "active": "GET /strategies/active",
                "status": "GET /strategies/{strategy_id}",
                "performance": "GET /strategies/{strategy_id}/performance",
            },
            "performance": "GET /performance/all",
            "risk": "GET /risk/status",
            "positions": "GET /positions",
        },
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        log_level=settings.log_level.lower(),
    )
