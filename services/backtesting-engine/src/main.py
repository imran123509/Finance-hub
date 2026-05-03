"""FastAPI application for backtesting engine."""
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from datetime import datetime
from typing import Dict, List, Any, Optional
import uuid
import json

from src.config.settings import settings
from src.data.models import BacktestRequest, BacktestResult, BacktestListResponse
from src.engine.backtest_engine import BacktestEngine
from src.utils.logger import get_logger


logger = get_logger(__name__)

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    docs_url="/docs",
    openapi_url="/openapi.json",
)

# In-memory storage (in production, use Redis or database)
backtest_results: Dict[str, Dict[str, Any]] = {}
engine = BacktestEngine()


# Sample strategies
def simple_sma_strategy(
    date: datetime,
    ohlcv: Any,
    positions: List[Any],
    cash: float,
    portfolio_value: float,
    params: Dict[str, Any],
) -> Dict[str, Any]:
    """Simple SMA crossover strategy (placeholder)."""
    # In a real implementation, this would calculate SMAs and generate signals
    # For now, return a hold signal
    return {"action": "hold"}


def momentum_strategy(
    date: datetime,
    ohlcv: Any,
    positions: List[Any],
    cash: float,
    portfolio_value: float,
    params: Dict[str, Any],
) -> Dict[str, Any]:
    """Momentum strategy (placeholder)."""
    return {"action": "hold"}


STRATEGIES = {
    "simple_sma": simple_sma_strategy,
    "momentum": momentum_strategy,
}


@app.on_event("startup")
async def startup_event():
    """Startup event."""
    logger.info(
        f"Starting {settings.app_name} on port {settings.app_port}"
    )


@app.get("/health")
async def health_check() -> Dict[str, str]:
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": settings.app_name,
        "version": settings.app_version,
    }


@app.post("/backtest/run")
async def run_backtest(
    request: BacktestRequest,
    background_tasks: BackgroundTasks,
) -> Dict[str, str]:
    """
    Run a backtest.

    Returns:
        Dict with backtest ID
    """
    try:
        # Validate inputs
        if not request.symbol:
            raise ValueError("Symbol is required")

        start = datetime.strptime(request.start_date, "%Y-%m-%d")
        end = datetime.strptime(request.end_date, "%Y-%m-%d")

        if start >= end:
            raise ValueError("start_date must be before end_date")

        if (end - start).days < 1:
            raise ValueError("Backtest period must be at least 1 day")

        # Generate backtest ID
        backtest_id = str(uuid.uuid4())

        # Get strategy
        strategy = STRATEGIES.get(request.strategy_name)
        if not strategy:
            raise ValueError(
                f"Unknown strategy: {request.strategy_name}. Available: {list(STRATEGIES.keys())}"
            )

        # Run backtest in background
        background_tasks.add_task(
            _run_backtest_task,
            backtest_id=backtest_id,
            request=request,
            strategy=strategy,
        )

        return {
            "id": backtest_id,
            "status": "pending",
            "message": "Backtest queued for execution",
        }

    except ValidationError as e:
        logger.error(f"Validation error: {e}")
        raise HTTPException(status_code=422, detail=str(e))
    except ValueError as e:
        logger.error(f"Value error: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error in run_backtest: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


def _run_backtest_task(
    backtest_id: str,
    request: BacktestRequest,
    strategy: callable,
):
    """Run backtest in background."""
    try:
        results = engine.run_backtest(
            strategy=strategy,
            symbol=request.symbol,
            start_date=request.start_date,
            end_date=request.end_date,
            initial_capital=request.initial_capital,
            params=request.params,
        )

        # Store results
        backtest_results[backtest_id] = {
            "status": "completed",
            "request": request.dict(),
            "results": results,
            "created_at": datetime.utcnow().isoformat(),
        }

        logger.info(f"Backtest {backtest_id} completed")

    except Exception as e:
        logger.error(f"Error running backtest {backtest_id}: {e}")
        backtest_results[backtest_id] = {
            "status": "failed",
            "error": str(e),
            "created_at": datetime.utcnow().isoformat(),
        }


@app.get("/backtest/results/{backtest_id}")
async def get_backtest_results(backtest_id: str) -> Dict[str, Any]:
    """
    Get backtest results.

    Args:
        backtest_id: ID of the backtest

    Returns:
        Backtest results or status
    """
    if backtest_id not in backtest_results:
        raise HTTPException(status_code=404, detail=f"Backtest {backtest_id} not found")

    backtest_data = backtest_results[backtest_id]
    status = backtest_data.get("status", "unknown")

    if status == "pending":
        return {
            "id": backtest_id,
            "status": "pending",
            "message": "Backtest is still running",
        }

    elif status == "failed":
        return {
            "id": backtest_id,
            "status": "failed",
            "error": backtest_data.get("error"),
        }

    else:  # completed
        request = backtest_data["request"]
        results = backtest_data["results"]

        # Format equity curve
        equity_curve = []
        for eq_point in results.get("equity_curve", []):
            if hasattr(eq_point, "dict"):
                equity_curve.append(eq_point.dict())
            else:
                equity_curve.append(eq_point)

        # Format trades
        trades = []
        for trade in results.get("trades", []):
            if hasattr(trade, "dict"):
                trade_dict = trade.dict()
            else:
                trade_dict = trade
            # Convert datetime objects to strings
            if "entry_date" in trade_dict and isinstance(trade_dict["entry_date"], datetime):
                trade_dict["entry_date"] = trade_dict["entry_date"].isoformat()
            if "exit_date" in trade_dict and isinstance(trade_dict["exit_date"], datetime):
                trade_dict["exit_date"] = trade_dict["exit_date"].isoformat()
            trades.append(trade_dict)

        return {
            "id": backtest_id,
            "status": "completed",
            "strategy_name": request["strategy_name"],
            "symbol": request["symbol"],
            "start_date": request["start_date"],
            "end_date": request["end_date"],
            "initial_capital": request["initial_capital"],
            "final_equity": results["total_return"] * request["initial_capital"]
            + request["initial_capital"],
            "total_return": results["total_return"],
            "total_return_percent": results["total_return_percent"],
            "cagr": results["cagr"],
            "annualized_volatility": results["annualized_volatility"],
            "sharpe_ratio": results["sharpe_ratio"],
            "sortino_ratio": results["sortino_ratio"],
            "max_drawdown": results["max_drawdown"],
            "max_drawdown_duration_days": results["max_drawdown_duration_days"],
            "calmar_ratio": results["calmar_ratio"],
            "win_rate": results["win_rate"],
            "profit_factor": results["profit_factor"],
            "avg_win_loss_ratio": results["avg_win_loss_ratio"],
            "num_trades": results["num_trades"],
            "num_winning_trades": results["num_winning_trades"],
            "num_losing_trades": results["num_losing_trades"],
            "avg_holding_period_days": results["avg_holding_period_days"],
            "best_trade": results["best_trade"],
            "worst_trade": results["worst_trade"],
            "best_day": results["best_day"],
            "worst_day": results["worst_day"],
            "total_commissions": results["total_commissions"],
            "var_95": results["var_95"],
            "cvar_95": results["cvar_95"],
            "execution_time_seconds": results["execution_time_seconds"],
            "equity_curve": equity_curve,
            "trades": trades,
            "created_at": backtest_data["created_at"],
        }


@app.get("/backtest/list")
async def list_backtests(
    limit: int = 100,
    offset: int = 0,
) -> BacktestListResponse:
    """
    List past backtests.

    Args:
        limit: Maximum number of results
        offset: Offset for pagination

    Returns:
        List of backtest summaries
    """
    items = []
    for backtest_id, data in list(backtest_results.items())[offset : offset + limit]:
        status = data.get("status", "unknown")
        request = data.get("request", {})
        results = data.get("results", {})

        item = {
            "id": backtest_id,
            "status": status,
            "strategy_name": request.get("strategy_name"),
            "symbol": request.get("symbol"),
            "start_date": request.get("start_date"),
            "end_date": request.get("end_date"),
            "initial_capital": request.get("initial_capital"),
            "created_at": data.get("created_at"),
        }

        if status == "completed":
            item.update(
                {
                    "total_return_percent": results.get("total_return_percent"),
                    "sharpe_ratio": results.get("sharpe_ratio"),
                    "max_drawdown": results.get("max_drawdown"),
                    "num_trades": results.get("num_trades"),
                    "execution_time_seconds": results.get("execution_time_seconds"),
                }
            )

        items.append(item)

    return BacktestListResponse(backtests=items, total=len(backtest_results))


@app.exception_handler(ValidationError)
async def validation_exception_handler(request, exc):
    """Handle validation errors."""
    return JSONResponse(status_code=422, content={"detail": str(exc)})


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=settings.app_host,
        port=settings.app_port,
        log_level=settings.log_level.lower(),
    )
