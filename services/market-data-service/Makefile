.PHONY: help install dev test lint format clean docker-build docker-up docker-down docker-logs

help:
	@echo "Market Data Service - Development Tasks"
	@echo "========================================"
	@echo ""
	@echo "Available targets:"
	@echo "  install         Install dependencies"
	@echo "  dev             Run development server"
	@echo "  test            Run tests with pytest"
	@echo "  test-cov        Run tests with coverage"
	@echo "  lint            Run pylint and flake8"
	@echo "  format          Format code with black and isort"
	@echo "  clean           Remove build artifacts"
	@echo "  docker-build    Build Docker image"
	@echo "  docker-up       Start Docker Compose stack"
	@echo "  docker-down     Stop Docker Compose stack"
	@echo "  docker-logs     View Docker Compose logs"
	@echo "  docs            Generate API documentation"
	@echo ""

install:
	pip install -r requirements.txt
	pip install -e . --no-deps

dev:
	uvicorn src.main:app --host 0.0.0.0 --port 8000 --reload

test:
	pytest tests/ -v --tb=short

test-cov:
	pytest tests/ -v --cov=src --cov-report=html --cov-report=term-missing

lint:
	pylint src/ --disable=all --enable=E,F
	flake8 src/ --count --select=E9,F63,F7,F82 --show-source --statistics

format:
	black src/ tests/
	isort src/ tests/

clean:
	find . -type f -name '*.pyc' -delete
	find . -type d -name '__pycache__' -delete
	find . -type d -name '.pytest_cache' -delete
	find . -type d -name '.coverage' -delete
	find . -type d -name 'htmlcov' -delete
	find . -type d -name '*.egg-info' -delete
	find . -type d -name 'dist' -delete
	find . -type d -name 'build' -delete

docker-build:
	docker-compose build

docker-up:
	docker-compose up -d
	@echo "Services starting... Waiting for health checks"
	@sleep 10
	@docker-compose ps

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f market-data-service

docker-test:
	docker-compose run --rm market-data-service pytest tests/ -v

docs:
	@echo "Generating API documentation..."
	@echo "API documentation available at: http://localhost:8000/docs"
	@echo "ReDoc documentation available at: http://localhost:8000/redoc"

.DEFAULT_GOAL := help
