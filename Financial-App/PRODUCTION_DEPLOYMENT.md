# Production Deployment Guide

## Overview

This guide covers the complete production deployment of the Financial AI App using Docker containers with comprehensive monitoring, logging, and backup systems.

## Quick Start

### Prerequisites

1. **Docker & Docker Compose**
   ```bash
   # Install Docker
   curl -fsSL https://get.docker.com -o get-docker.sh
   sudo sh get-docker.sh
   
   # Install Docker Compose
   sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
   sudo chmod +x /usr/local/bin/docker-compose
   ```

2. **Environment Configuration**
   - Copy `.env.production` and update with your production values
   - Set secure passwords for all services
   - Configure external service APIs (OpenAI, bank APIs, etc.)

### Deploy to Production

```bash
# Quick deployment
./deploy.sh

# Build images only
./deploy.sh --build-only

# Deploy without database backup
./deploy.sh --no-backup

# Force deployment without confirmation
./deploy.sh --force
```

## Architecture

### Services Overview

| Service | Port | Description |
|---------|------|-------------|
| Frontend | 3000 | Next.js React application |
| Backend | 3001 | Node.js API server |
| PostgreSQL | 5432 | Primary database |
| Redis | 6379 | Cache and session store |
| Nginx | 80/443 | Reverse proxy and load balancer |
| Prometheus | 9090 | Metrics collection |
| Grafana | 3003 | Monitoring dashboard |
| Elasticsearch | 9200 | Log storage (optional) |
| Logstash | 5044 | Log processing (optional) |
| Kibana | 5601 | Log visualization (optional) |

### Network Configuration

- All services run on `financial-ai-network` (172.20.0.0/16)
- External access only through Nginx reverse proxy
- Internal service communication on dedicated network

## SSL/TLS Configuration

### Development/Staging (Self-Signed)
```bash
cd ssl
./generate-ssl.sh
```

### Production (Let's Encrypt)
```bash
# Install certbot
sudo apt-get install certbot python3-certbot-nginx

# Obtain certificates
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# Update nginx configuration with your domain
# Copy certificates to ssl/ directory
```

## Environment Configuration

### Required Environment Variables

```env
# Database
DB_PASSWORD=secure_database_password
DATABASE_URL=postgresql://financial_user:password@postgres:5432/financial_ai_production

# Security
JWT_SECRET=your_jwt_secret_256_bits_minimum
SESSION_SECRET=your_session_secret
REDIS_PASSWORD=secure_redis_password

# CORS
CORS_ORIGIN=https://your-domain.com

# External APIs
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key
BANK_API_KEY=your_bank_api_key
EXCHANGE_RATE_API_KEY=your_exchange_rate_key

# Monitoring
GRAFANA_PASSWORD=secure_grafana_password
SENTRY_DSN=your_sentry_dsn

# Backup
S3_BUCKET=your-backup-bucket
AWS_ACCESS_KEY_ID=your_aws_key
AWS_SECRET_ACCESS_KEY=your_aws_secret
```

## Monitoring & Observability

### Grafana Dashboards

1. **System Overview**
   - API request rates and response times
   - System resource usage (CPU, memory)
   - Database and Redis performance
   - Service health status

2. **Business Metrics**
   - Transaction processing rates
   - AI API call latency
   - OCR processing performance
   - Email delivery rates

### Prometheus Metrics

- HTTP request duration and count
- Database query performance
- AI API call metrics
- Financial transaction counters
- System resource metrics

### Log Management (ELK Stack)

- Application logs (JSON format)
- Nginx access and error logs
- System metrics and events
- Centralized log search and analysis

## Backup & Recovery

### Automated Backups

- **Schedule**: Daily at 2:00 AM UTC
- **Retention**: 30 days local, 90 days S3
- **Compression**: Gzip compression
- **Verification**: Integrity checks

### Manual Backup
```bash
# Create backup
docker-compose -f docker-compose.production.yml exec backup /usr/local/bin/backup.sh

# List backups
docker-compose -f docker-compose.production.yml exec backup /usr/local/bin/restore.sh --list

# Restore from backup
docker-compose -f docker-compose.production.yml exec backup /usr/local/bin/restore.sh -f /backups/financial_ai_backup_20231201_120000.sql.gz
```

## Performance Optimization

### Database
- Connection pooling (5-20 connections)
- Optimized PostgreSQL configuration
- Proper indexing strategy

### Application
- Response compression (gzip)
- Static asset caching
- Memory limits and health checks

### Infrastructure
- HTTP/2 enabled
- Rate limiting per endpoint
- Resource constraints per service

## Security

### Network Security
- Services isolated on private network
- Only Nginx exposed to public internet
- Internal communication over encrypted channels

### Application Security
- JWT token authentication
- CORS configuration
- Security headers (helmet.js)
- Rate limiting and DDoS protection

### Data Security
- Database encryption at rest
- Secure password hashing (bcrypt)
- API key management
- Audit logging

## Scaling Considerations

### Horizontal Scaling
- Load balancer configuration
- Database read replicas
- Redis clustering
- Container orchestration (Kubernetes)

### Vertical Scaling
- Increase resource limits in docker-compose.yml
- Optimize database configuration
- Monitor and adjust based on metrics

## Troubleshooting

### Common Issues

1. **Service Won't Start**
   ```bash
   # Check logs
   docker-compose -f docker-compose.production.yml logs service-name
   
   # Check resource usage
   docker stats
   ```

2. **Database Connection Issues**
   ```bash
   # Test database connectivity
   docker-compose -f docker-compose.production.yml exec backend node -e "console.log('DB test')"
   
   # Check database logs
   docker-compose -f docker-compose.production.yml logs postgres
   ```

3. **SSL Certificate Issues**
   ```bash
   # Verify certificates
   openssl x509 -in ssl/cert.pem -text -noout
   
   # Test SSL connection
   openssl s_client -connect your-domain.com:443
   ```

### Log Locations
- Application logs: `./logs/app.log`
- Nginx logs: `./logs/nginx/`
- Service logs: `docker-compose logs <service>`

## Maintenance

### Regular Tasks

1. **Weekly**
   - Review monitoring dashboards
   - Check backup success
   - Review security logs

2. **Monthly**
   - Update Docker images
   - Review and rotate logs
   - Security patch updates

3. **Quarterly**
   - Performance optimization review
   - Capacity planning
   - Disaster recovery testing

### Update Deployment
```bash
# Pull latest code
git pull origin main

# Rebuild and deploy
./deploy.sh --force
```

## Support

### Health Checks
- Application: `http://your-domain.com/health`
- API: `http://your-domain.com/api/v1/health`
- Metrics: `http://your-domain.com/metrics`

### Monitoring URLs
- Grafana: `http://your-domain.com:3003`
- Prometheus: `http://your-domain.com:9090`
- Kibana: `http://your-domain.com:5601` (if ELK enabled)

For additional support or issues, refer to the application logs and monitoring dashboards.