#!/bin/bash

# Financial AI App Production Deployment Script

set -e

# Configuration
PROJECT_NAME="financial-ai"
COMPOSE_FILE="docker-compose.production.yml"
ENV_FILE=".env.production"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Usage function
usage() {
    echo "Usage: $0 [OPTIONS]"
    echo "Options:"
    echo "  --build-only    Build images without starting services"
    echo "  --no-backup     Skip database backup before deployment"
    echo "  --force         Force deployment without confirmation"
    echo "  --help          Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0                    # Full deployment with backup"
    echo "  $0 --build-only       # Build images only"
    echo "  $0 --no-backup        # Deploy without backup"
    exit 1
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    # Check if Docker is installed and running
    if ! command -v docker &> /dev/null; then
        error "Docker is not installed"
        exit 1
    fi
    
    if ! docker info &> /dev/null; then
        error "Docker is not running"
        exit 1
    fi
    
    # Check if Docker Compose is available
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        error "Docker Compose is not installed"
        exit 1
    fi
    
    # Check if .env.production exists
    if [ ! -f "$ENV_FILE" ]; then
        error "Production environment file ($ENV_FILE) not found"
        exit 1
    fi
    
    # Check if docker-compose.production.yml exists
    if [ ! -f "$COMPOSE_FILE" ]; then
        error "Production compose file ($COMPOSE_FILE) not found"
        exit 1
    fi
    
    success "Prerequisites check passed"
}

# Load environment variables
load_environment() {
    log "Loading environment variables from $ENV_FILE"
    
    # Export variables from .env.production
    set -a
    source $ENV_FILE
    set +a
    
    # Validate required environment variables
    required_vars=("DB_PASSWORD" "JWT_SECRET" "REDIS_PASSWORD")
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            error "Required environment variable $var is not set"
            exit 1
        fi
    done
    
    success "Environment variables loaded"
}

# Create SSL certificates
setup_ssl() {
    log "Setting up SSL certificates..."
    
    if [ ! -f "ssl/cert.pem" ] || [ ! -f "ssl/key.pem" ]; then
        warning "SSL certificates not found, generating self-signed certificates"
        cd ssl
        ./generate-ssl.sh
        cd ..
        warning "Using self-signed certificates. For production, replace with certificates from a trusted CA"
    else
        success "SSL certificates found"
    fi
}

# Backup database
backup_database() {
    if [ "$SKIP_BACKUP" = true ]; then
        warning "Skipping database backup as requested"
        return
    fi
    
    log "Creating database backup..."
    
    # Check if backup container is running
    if docker-compose -f $COMPOSE_FILE ps backup | grep -q "Up"; then
        docker-compose -f $COMPOSE_FILE exec backup /usr/local/bin/backup.sh
        success "Database backup completed"
    else
        warning "Backup container not running, skipping backup"
    fi
}

# Build Docker images
build_images() {
    log "Building Docker images..."
    
    # Build backend image
    log "Building backend image..."
    docker-compose -f $COMPOSE_FILE build backend
    
    # Build frontend image
    log "Building frontend image..."
    docker-compose -f $COMPOSE_FILE build frontend
    
    # Build backup image
    log "Building backup image..."
    docker-compose -f $COMPOSE_FILE build backup
    
    success "Docker images built successfully"
}

# Deploy services
deploy_services() {
    log "Deploying services..."
    
    # Stop existing services
    log "Stopping existing services..."
    docker-compose -f $COMPOSE_FILE down --remove-orphans
    
    # Start core infrastructure first
    log "Starting database and Redis..."
    docker-compose -f $COMPOSE_FILE up -d postgres redis
    
    # Wait for database to be ready
    log "Waiting for database to be ready..."
    until docker-compose -f $COMPOSE_FILE exec postgres pg_isready -U financial_user -d financial_ai_production; do
        sleep 5
    done
    
    # Start backend
    log "Starting backend..."
    docker-compose -f $COMPOSE_FILE up -d backend
    
    # Wait for backend to be ready
    log "Waiting for backend to be ready..."
    until docker-compose -f $COMPOSE_FILE exec backend curl -f http://localhost:3001/health; do
        sleep 5
    done
    
    # Start frontend
    log "Starting frontend..."
    docker-compose -f $COMPOSE_FILE up -d frontend
    
    # Start nginx
    log "Starting nginx..."
    docker-compose -f $COMPOSE_FILE up -d nginx
    
    # Start monitoring services
    log "Starting monitoring services..."
    docker-compose -f $COMPOSE_FILE up -d prometheus grafana
    
    # Start backup service
    log "Starting backup service..."
    docker-compose -f $COMPOSE_FILE up -d backup
    
    success "All services deployed successfully"
}

# Verify deployment
verify_deployment() {
    log "Verifying deployment..."
    
    # Check service health
    services=("postgres" "redis" "backend" "frontend" "nginx" "prometheus" "grafana")
    
    for service in "${services[@]}"; do
        if docker-compose -f $COMPOSE_FILE ps $service | grep -q "Up"; then
            success "$service is running"
        else
            error "$service is not running"
            docker-compose -f $COMPOSE_FILE logs $service
            exit 1
        fi
    done
    
    # Test application endpoints
    log "Testing application endpoints..."
    
    # Test health endpoint
    if curl -f http://localhost:3001/health &> /dev/null; then
        success "Backend health check passed"
    else
        error "Backend health check failed"
        exit 1
    fi
    
    # Test frontend
    if curl -f http://localhost:3000 &> /dev/null; then
        success "Frontend health check passed"
    else
        error "Frontend health check failed"
        exit 1
    fi
    
    success "Deployment verification completed"
}

# Show deployment summary
show_summary() {
    log "Deployment Summary"
    echo ""
    echo "Services Status:"
    docker-compose -f $COMPOSE_FILE ps
    echo ""
    echo "Application URLs:"
    echo "  Frontend: http://localhost:3000"
    echo "  Backend API: http://localhost:3001"
    echo "  Grafana: http://localhost:3003"
    echo "  Prometheus: http://localhost:9090"
    echo ""
    echo "Important Notes:"
    echo "  - Using self-signed SSL certificates (replace for production)"
    echo "  - Default Grafana password: \${GRAFANA_PASSWORD}"
    echo "  - Backup schedule: Daily at 2:00 AM"
    echo "  - Logs location: ./logs/"
    echo ""
    success "Financial AI App deployed successfully!"
}

# Cleanup function
cleanup() {
    if [ $? -ne 0 ]; then
        error "Deployment failed!"
        log "Cleaning up..."
        docker-compose -f $COMPOSE_FILE down --remove-orphans
    fi
}

# Main execution
main() {
    local build_only=false
    local skip_backup=false
    local force_deploy=false
    
    # Parse command line arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --build-only)
                build_only=true
                shift
                ;;
            --no-backup)
                skip_backup=true
                shift
                ;;
            --force)
                force_deploy=true
                shift
                ;;
            --help)
                usage
                ;;
            *)
                echo "Unknown option: $1"
                usage
                ;;
        esac
    done
    
    export SKIP_BACKUP=$skip_backup
    
    # Set trap for cleanup
    trap cleanup EXIT
    
    log "Starting Financial AI App production deployment"
    
    check_prerequisites
    load_environment
    setup_ssl
    
    # Confirmation prompt
    if [ "$force_deploy" != true ] && [ "$build_only" != true ]; then
        echo ""
        echo "This will deploy the Financial AI App to production."
        echo "Environment: $NODE_ENV"
        echo "Database: $DATABASE_URL"
        echo ""
        read -p "Are you sure you want to continue? (yes/no): " confirmation
        
        if [ "$confirmation" != "yes" ]; then
            log "Deployment cancelled by user"
            exit 0
        fi
    fi
    
    build_images
    
    if [ "$build_only" = true ]; then
        success "Docker images built successfully. Use 'docker-compose -f $COMPOSE_FILE up -d' to start services."
        exit 0
    fi
    
    backup_database
    deploy_services
    verify_deployment
    show_summary
    
    # Clear trap
    trap - EXIT
}

# Run main function
main "$@"