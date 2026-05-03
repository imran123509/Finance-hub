#!/bin/bash

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DOCKER_COMPOSE_FILE="docker-compose.yml"
DOCKER_COMPOSE_DEV_FILE="docker-compose.dev.yml"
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

check_docker_compose() {
    if ! command -v docker-compose &> /dev/null; then
        if ! docker compose version &> /dev/null; then
            print_error "Docker Compose is not installed"
            exit 1
        fi
        DOCKER_COMPOSE_CMD="docker compose"
    else
        DOCKER_COMPOSE_CMD="docker-compose"
    fi
}

get_running_services() {
    cd "$PROJECT_ROOT"
    $DOCKER_COMPOSE_CMD ps -q
}

stop_services() {
    print_header "Stopping Services"

    cd "$PROJECT_ROOT"

    local running=$($DOCKER_COMPOSE_CMD ps -q | wc -l)

    if [ "$running" -eq 0 ]; then
        print_info "No running services found"
        return 0
    fi

    print_info "Stopping $running running containers..."
    $DOCKER_COMPOSE_CMD stop

    if [ $? -eq 0 ]; then
        print_success "All services stopped"
    else
        print_error "Failed to stop services"
        return 1
    fi
}

remove_containers() {
    print_header "Removing Containers"

    cd "$PROJECT_ROOT"

    print_info "Removing containers..."
    $DOCKER_COMPOSE_CMD rm -f

    if [ $? -eq 0 ]; then
        print_success "All containers removed"
    else
        print_error "Failed to remove containers"
        return 1
    fi
}

remove_volumes() {
    print_header "Managing Volumes"

    read -p "Do you want to remove volumes? This will DELETE all data (yes/no) " -n 1 -r
    echo

    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_warning "Removing volumes - this cannot be undone!"
        cd "$PROJECT_ROOT"
        $DOCKER_COMPOSE_CMD down -v

        if [ $? -eq 0 ]; then
            print_success "Volumes removed"
        else
            print_error "Failed to remove volumes"
            return 1
        fi
    else
        print_info "Volumes preserved"
    fi
}

remove_images() {
    print_header "Managing Images"

    read -p "Do you want to remove Docker images? (yes/no) " -n 1 -r
    echo

    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_info "Removing Docker images..."
        cd "$PROJECT_ROOT"

        local images=$(docker images | grep -E "trading-hub|api-gateway|market-data|trading-engine|order-management|portfolio|backtesting" | awk '{print $3}')

        if [ -z "$images" ]; then
            print_info "No trading hub images found"
            return 0
        fi

        echo "$images" | xargs docker rmi -f 2>/dev/null || true

        if [ $? -eq 0 ]; then
            print_success "Images removed"
        else
            print_warning "Some images could not be removed (they may be in use)"
        fi
    else
        print_info "Images preserved"
    fi
}

remove_networks() {
    print_header "Managing Networks"

    print_info "Removing custom networks..."
    docker network rm trading-network 2>/dev/null || true

    if [ $? -eq 0 ]; then
        print_success "Networks removed"
    fi
}

cleanup_logs() {
    print_header "Cleaning Up Logs"

    print_info "Removing log files..."

    local log_files=$(find "$PROJECT_ROOT" -name "*.log" -o -name ".logs" 2>/dev/null)

    if [ -n "$log_files" ]; then
        echo "$log_files" | xargs rm -f
        print_success "Log files removed"
    else
        print_info "No log files found"
    fi
}

show_status() {
    print_header "Service Status"

    cd "$PROJECT_ROOT"

    local count=$($DOCKER_COMPOSE_CMD ps -q | wc -l)

    if [ "$count" -eq 0 ]; then
        print_success "All services are stopped"
    else
        print_warning "$count service(s) still running"
        $DOCKER_COMPOSE_CMD ps
    fi
}

print_summary() {
    print_header "Teardown Complete"

    echo -e "${GREEN}Finance Trading Hub services have been shut down${NC}\n"

    echo "Summary:"
    echo -e "  ${BLUE}Containers:${NC}  Removed"
    echo -e "  ${BLUE}Volumes:${NC}     $([ "$1" == "volumes" ] && echo "Removed" || echo "Preserved")"
    echo -e "  ${BLUE}Images:${NC}      $([ "$2" == "images" ] && echo "Removed" || echo "Preserved")"
    echo ""

    echo "To restart:"
    echo -e "  ${BLUE}Run:${NC} ./infrastructure/scripts/setup.sh"
    echo ""
}

# Main script
main() {
    print_header "Finance Trading Hub - Teardown"

    check_docker_compose

    read -p "Are you sure you want to shut down all services? (yes/no) " -n 1 -r
    echo

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Teardown cancelled"
        exit 0
    fi

    # Run teardown steps
    stop_services || exit 1
    remove_containers || exit 1
    remove_volumes
    remove_images
    remove_networks
    cleanup_logs

    show_status
    print_summary
}

# Run main function
if [ "${BASH_SOURCE[0]}" == "${0}" ]; then
    main
fi
