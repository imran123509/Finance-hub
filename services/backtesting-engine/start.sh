#!/bin/bash

# Backtesting Engine Startup Script

set -e

echo "Starting Backtesting Engine..."

# Check if Python 3.11+ is available
python_version=$(python3 --version 2>&1 | awk '{print $2}')
echo "Python version: $python_version"

# Install dependencies if needed
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

echo "Activating virtual environment..."
source venv/bin/activate

echo "Installing dependencies..."
pip install -r requirements.txt

echo "Running tests..."
pytest tests/ -v --tb=short

echo "Starting FastAPI server..."
uvicorn src.main:app --host 0.0.0.0 --port 8003 --reload
