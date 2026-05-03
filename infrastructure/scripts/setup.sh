#!/bin/bash

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="finance-trading-hub"
DOCKER_COMPOSE_FILE="docker-compose.yml"
DOCKER_COMPOSE_DEV_FILE="docker-compose.dev.yml"
ENV_EXAMPLE_FILE=".env.example"
ENV_FILE=".env"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$(dirname "$SCRIPT_DIR")")"

# Functions
print_header() {
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}========================================${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}! $1${NC}"
}

print_info() {
    echo -e "${BLUE}→ $1${NC}"
}

check_prerequisites() {
    print_header "Checking Prerequisites"

    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed"
        echo "Please install Docker from https://docs.docker.com/get-docker/"
        exit 1
    fi
    print_success "Docker found: $(docker --version)"

    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        if ! docker compose version &> /dev/null; then
            print_error "Docker Compose is not installed"
            echo "Please install Docker Compose from https://docs.docker.com/compose/install/"
            exit 1
        fi
        DOCKER_COMPOSE_CMD="docker compose"
    else
        DOCKER_COMPOSE_CMD="docker-compose"
    fi
    print_success "Docker Compose found: $($DOCKER_COMPOSE_CMD --version)"

    # Check Docker daemon
    if ! docker ps &> /dev/null; then
        print_error "Docker daemon is not running"
        echo "Please start Docker and try again"
        exit 1
    fi
    print_success "Docker daemon is running"

    # Check available disk space
    AVAILABLE_SPACE=$(df "$PROJECT_ROOT" | awk 'NR==2 {print $4}')
    REQUIRED_SPACE=$((50 * 1024 * 1024)) # 50GB in KB
    if [ "$AVAILABLE_SPACE" -lt "$REQUIRED_SPACE" ]; then
        print_warning "Low disk space available: $(numfmt --to=iec $((AVAILABLE_SPACE * 1024)) 2>/dev/null || echo "$AVAILABLE_SPACE KB")"
    else
        print_success "Sufficient disk space available"
    fi

    # Check available memory
    AVAILABLE_MEMORY=$(free -m | awk 'NR==2 {print $7}')
    if [ "$AVAILABLE_MEMORY" -lt 4096 ]; then
        print_warning "Low available memory: ${AVAILABLE_MEMORY}MB (recommended: 4GB+)"
    else
        print_success "Sufficient memory available: ${AVAILABLE_MEMORY}MB"
    fi
}

setup_environment() {
    print_header "Setting Up Environment"

    cd "$PROJECT_ROOT"

    if [ ! -f "$ENV_FILE" ]; then
        if [ ! -f "$ENV_EXAMPLE_FILE" ]; then
            print_error "Environment template file not found: $ENV_EXAMPLE_FILE"
            exit 1
        fi
        print_info "Copying $ENV_EXAMPLE_FILE to $ENV_FILE"
        cp "$ENV_EXAMPLE_FILE" "$ENV_FILE"
        print_success "Environment file created"
        print_warning "Please review and update $ENV_FILE with your configuration"
    else
        print_success "Environment file already exists"
    fi
}

build_images() {
    print_header "Building Docker Images"

    cd "$PROJECT_ROOT"

    print_info "Building all Docker images (this may take several minutes)..."

    # Build images
    if [ "$1" == "dev" ]; then
        $DOCKER_COMPOSE_CMD -f "$DOCKER_COMPOSE_FILE" -f "$DOCKER_COMPOSE_DEV_FILE" build --no-cache
    else
        $DOCKER_COMPOSE_CMD -f "$DOCKER_COMPOSE_FILE" build --no-cache
    fi

    if [ $? -eq 0 ]; then
        print_success "All Docker images built successfully"
    else
        print_error "Failed to build Docker images"
        exit 1
    fi
}

start_infrastructure() {
    print_header "Starting Infrastructure"

    cd "$PROJECT_ROOT"

    print_info "Starting infrastructure services (Zookeeper, Kafka, Redis, PostgreSQL)..."

    if [ "$1" == "dev" ]; then
        $DOCKER_COMPOSE_CMD -f "$DOCKER_COMPOSE_FILE" -f "$DOCKER_COMPOSE_DEV_FILE" up -d zookeeper kafka redis postgres
    else
        $DOCKER_COMPOSE_CMD -f "$DOCKER_COMPOSE_FILE" up -d zookeeper kafka redis postgres
    fi

    if [ $? -eq 0 ]; then
        print_success "Infrastructure services started"
    else
        print_error "Failed to start infrastructure services"
        exit 1
    fi
}

wait_for_health_checks() {
    print_header "Waiting for Health Checks"

    local max_attempts=60
    local attempt=0
    local all_healthy=false

    while [ $attempt -lt $max_attempts ]; do
        all_healthy=true

        # Check Zookeeper
        if ! nc -z localhost 2181 2>/dev/null; then
            all_healthy=false
            print_info "Waiting for Zookeeper..."
        else
            print_success "Zookeeper is healthy"
        fi

        # Check Kafka
        if ! nc -z localhost 9092 2>/dev/null; then
            all_healthy=false
            print_info "Waiting for Kafka..."
        else
            print_success "Kafka is healthy"
        fi

        # Check Redis
        if ! nc -z localhost 6379 2>/dev/null; then
            all_healthy=false
            print_info "Waiting for Redis..."
        else
            print_success "Redis is healthy"
        fi

        # Check PostgreSQL
        if ! nc -z localhost 5432 2>/dev/null; then
            all_healthy=false
            print_info "Waiting for PostgreSQL..."
        else
            print_success "PostgreSQL is healthy"
        fi

        if [ "$all_healthy" = true ]; then
            print_success "All infrastructure services are healthy"
            return 0
        fi

        attempt=$((attempt + 1))
        sleep 5
    done

    print_error "Health check timeout - some services did not become healthy"
    return 1
}

start_application_services() {
    print_header "Starting Application Services"

    cd "$PROJECT_ROOT"

    print_info "Starting application services..."

    if [ "$1" == "dev" ]; then
        $DOCKER_COMPOSE_CMD -f "$DOCKER_COMPOSE_FILE" -f "$DOCKER_COMPOSE_DEV_FILE" up -d api-gateway market-data-service trading-engine order-management portfolio-service backtesting-engine frontend
    else
        $DOCKER_COMPOSE_CMD -f "$DOCKER_COMPOSE_FILE" up -d api-gateway market-data-service trading-engine order-management portfolio-service backtesting-engine frontend
    fi

    if [ $? -eq 0 ]; then
        print_success "Application services started"
    else
        print_error "Failed to start application services"
        return 1
    fi
}

wait_for_application() {
    print_header "Waiting for Application Services"

    local max_attempts=30
    local attempt=0

    while [ $attempt -lt $max_attempts ]; do
        if curl -sf http://localhost:3000/health >/dev/null 2>&1; then
            print_success "API Gateway is healthy"
            break
        fi
        print_info "Waiting for API Gateway to be ready..."
        attempt=$((attempt + 1))
        sleep 2
    done

    if [ $attempt -ge $max_attempts ]; then
        print_warning "API Gateway health check timed out - it may still be starting"
    fi
}

print_summary() {
    print_header "Setup Complete"

    echo -e "${GREEN}Finance Trading Hub is running!${NC}\n"

    echo "Access URLs:"
    echo -e "  ${BLUE}Frontend:${NC}              http://localhost:3100"
    echo -e "  ${BLUE}API Gateway:${NC}           http://localhost:3000"
    echo -e "  ${BLUE}Market Data Service:${NC}   http://localhost:8001"
    echo -e "  ${BLUE}Trading Engine:${NC}        http://localhost:8002"
    echo -e "  ${BLUE}Order Management:${NC}      http://localhost:3001"
    echo -e "  ${BLUE}Portfolio Service:${NC}     http://localhost:3002"
    echo -e "  ${BLUE}Backtesting Engine:${NC}    http://localhost:8003"
    echo ""

    echo "Database Access:"
    echo -e "  ${BLUE}PostgreSQL:${NC}  psql -h localhost -U trading_hub -d trading_hub"
    echo -e "  ${BLUE}Redis:${NC}       redis-cli -h localhost"
    echo ""

    echo "Useful Commands:"
    echo -e "  ${BLUE}View logs:${NC}              $DOCKER_COMPOSE_CMD logs -f [service]"
    echo -e "  ${BLUE}Stop services:${NC}         $DOCKER_COMPOSE_CMD down"
    echo -e "  ${BLUE}Restart services:${NC}      $DOCKER_COMPOSE_CMD restart [service]"
    echo -e "  ${BLUE}View status:${NC}           $DOCKER_COMPOSE_CMD ps"
    echo ""

    if [ "$1" == "dev" ]; then
        echo "Development Mode:"
        echo -e "  ${BLUE}Debug ports available for Node.js services:${NC}"
        echo "    - API Gateway: 9229"
        echo "    - Market Data: 9230"
        echo "    - Trading Engine: 9231"
        echo "    - Order Management: 9232"
        echo "    - Portfolio Service: 9233"
        echo "    - Backtesting Engine: 9234"
        echo ""
    fi

    echo "Next Steps:"
    echo "  1. Review and update .env file with your configuration"
    echo "  2. Access the frontend at http://localhost:3100"
    echo "  3. Check logs for any errors: $DOCKER_COMPOSE_CMD logs"
    echo "  4. Configure market data API keys in .env"
    echo ""
}

cleanup_on_error() {
    print_error "Setup failed. Cleaning up..."
    cd "$PROJECT_ROOT"
    $DOCKER_COMPOSE_CMD down --volumes
    exit 1
}

# Main script
main() {
    local dev_mode="$1"

    print_header "Finance Trading Hub - Infrastructure Setup"

    # Trap errors
    trap cleanup_on_error ERR

    # Run setup steps
    check_prerequisites
    setup_environment

    # Ask user if they want to build and start
    read -p "Do you want to build and start services now? (yes/no) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Setup preparation complete. Run '$DOCKER_COMPOSE_CMD up -d' to start services."
        exit 0
    fi

    build_images "$dev_mode"
    start_infrastructure "$dev_mode"

    if ! wait_for_health_checks; then
        cleanup_on_error
    fi

    start_application_services "$dev_mode"
    wait_for_application
    print_summary "$dev_mode"
}

# Run main function
if [ "${BASH_SOURCE[0]}" == "${0}" ]; then
    main "$1"
fi
