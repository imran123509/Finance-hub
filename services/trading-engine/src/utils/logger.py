"""
Structured logging configuration
JSON formatted logs for production environments
"""

import logging
import sys
from pythonjsonlogger import jsonlogger
from src.config.settings import settings


def setup_logging():
    """Configure structured JSON logging"""
    root_logger = logging.getLogger()
    root_logger.setLevel(settings.log_level)

    # JSON formatter for stdout
    json_formatter = jsonlogger.JsonFormatter(
        '%(timestamp)s %(level)s %(name)s %(message)s',
        timestamp=True
    )

    # Console handler with JSON formatting
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setFormatter(json_formatter)
    root_logger.addHandler(console_handler)

    return root_logger


def get_logger(name: str) -> logging.Logger:
    """Get a logger instance with structured formatting"""
    return logging.getLogger(name)
