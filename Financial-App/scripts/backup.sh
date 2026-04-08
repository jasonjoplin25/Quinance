#!/bin/bash

# Financial AI App Backup Script
# This script creates backups of the database and uploads them to S3

set -e

# Configuration
DB_HOST=${DB_HOST:-localhost}
DB_NAME=${DB_NAME:-financial_ai_production}
DB_USER=${DB_USER:-financial_user}
DB_PASSWORD=${DB_PASSWORD}
BACKUP_DIR="/backups"
S3_BUCKET=${S3_BUCKET}
RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-30}

# Create timestamp
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/financial_ai_backup_${TIMESTAMP}.sql"
BACKUP_FILE_COMPRESSED="${BACKUP_FILE}.gz"

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

# Check if required environment variables are set
check_env() {
    if [ -z "$DB_PASSWORD" ]; then
        log "ERROR: DB_PASSWORD environment variable is not set"
        exit 1
    fi
    
    if [ -z "$S3_BUCKET" ]; then
        log "WARNING: S3_BUCKET not set, backup will only be stored locally"
    fi
}

# Create database backup
create_backup() {
    log "Starting database backup for $DB_NAME"
    
    # Set PGPASSWORD for pg_dump
    export PGPASSWORD=$DB_PASSWORD
    
    # Create backup directory if it doesn't exist
    mkdir -p $BACKUP_DIR
    
    # Create database dump
    pg_dump -h $DB_HOST -U $DB_USER -d $DB_NAME \
        --verbose \
        --no-password \
        --format=custom \
        --blobs \
        --file=$BACKUP_FILE
    
    if [ $? -eq 0 ]; then
        log "Database backup created successfully: $BACKUP_FILE"
    else
        log "ERROR: Database backup failed"
        exit 1
    fi
    
    # Compress backup
    gzip $BACKUP_FILE
    log "Backup compressed: $BACKUP_FILE_COMPRESSED"
    
    # Get backup size
    BACKUP_SIZE=$(du -h $BACKUP_FILE_COMPRESSED | cut -f1)
    log "Backup size: $BACKUP_SIZE"
}

# Upload to S3
upload_to_s3() {
    if [ -n "$S3_BUCKET" ]; then
        log "Uploading backup to S3 bucket: $S3_BUCKET"
        
        # Upload to S3
        aws s3 cp $BACKUP_FILE_COMPRESSED s3://$S3_BUCKET/database-backups/$(basename $BACKUP_FILE_COMPRESSED)
        
        if [ $? -eq 0 ]; then
            log "Backup uploaded to S3 successfully"
        else
            log "ERROR: Failed to upload backup to S3"
            exit 1
        fi
    else
        log "Skipping S3 upload (S3_BUCKET not configured)"
    fi
}

# Clean up old backups
cleanup_old_backups() {
    log "Cleaning up backups older than $RETENTION_DAYS days"
    
    # Local cleanup
    find $BACKUP_DIR -name "financial_ai_backup_*.sql.gz" -mtime +$RETENTION_DAYS -delete
    
    # S3 cleanup (if configured)
    if [ -n "$S3_BUCKET" ]; then
        # List and delete old S3 objects
        CUTOFF_DATE=$(date -d "$RETENTION_DAYS days ago" +%Y-%m-%d)
        aws s3 ls s3://$S3_BUCKET/database-backups/ | while read -r line; do
            OBJECT_DATE=$(echo $line | awk '{print $1}')
            OBJECT_NAME=$(echo $line | awk '{print $4}')
            
            if [ "$OBJECT_DATE" \< "$CUTOFF_DATE" ]; then
                log "Deleting old S3 backup: $OBJECT_NAME"
                aws s3 rm s3://$S3_BUCKET/database-backups/$OBJECT_NAME
            fi
        done
    fi
    
    log "Cleanup completed"
}

# Verify backup integrity
verify_backup() {
    log "Verifying backup integrity"
    
    # Test if the compressed file is valid
    gunzip -t $BACKUP_FILE_COMPRESSED
    
    if [ $? -eq 0 ]; then
        log "Backup integrity verified"
    else
        log "ERROR: Backup integrity check failed"
        exit 1
    fi
}

# Send notification (optional)
send_notification() {
    local status=$1
    local message=$2
    
    if [ -n "$WEBHOOK_URL" ]; then
        curl -X POST $WEBHOOK_URL \
            -H 'Content-Type: application/json' \
            -d "{\"text\":\"Financial AI Backup $status: $message\"}"
    fi
}

# Main execution
main() {
    log "Starting Financial AI backup process"
    
    check_env
    
    trap 'log "Backup process interrupted"; exit 1' INT TERM
    
    create_backup
    verify_backup
    upload_to_s3
    cleanup_old_backups
    
    log "Backup process completed successfully"
    send_notification "SUCCESS" "Backup completed for $DB_NAME at $(date)"
}

# Run main function
main "$@"