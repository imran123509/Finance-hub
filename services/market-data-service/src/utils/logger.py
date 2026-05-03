"""Structured JSON logging configuration."""

import logging
import sys
import json
from logging.handlers import RotatingFileHandler
from pythonjsonlogger import jsonlogger


def get_logger(name: str) -> logging.Logger:
    """
    Get a configured logger with JSON formatting.

    Args:
        name: Logger name (usually __name__)

    Returns:
        Configured logger instance
    """
    logger = logging.getLogger(name)

    # Avoid adding duplicate handlers
    if logger.handlers:
        return logger

    logger.setLevel(logging.DEBUG)

    # JSON formatter
    json_formatter = jsonlogger.JsonFormatter(
        fmt="%(timestamp)s %(level)s %(name)s %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S%z",
        rename_fields={"levelname": "level"},
    )

    # Console handler with JSON output
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(json_formatter)
    logger.addHandler(console_handler)

    # File handler with rotation
    try:
        file_handler = RotatingFileHandler(
            "logs/market-data-service.log",
            maxBytes=10485760,  # 10MB
            backupCount=5,
        )
        file_handler.setLevel(logging.DEBUG)
        file_handler.setFormatter(json_formatter)
        logger.addHandler(file_handler)
    except (FileNotFoundError, PermissionError) as e:
        logger.warning(f"Could not create file handler: {e}")

    # Prevent propagation to root logger
    logger.propagate = False

    return logger
