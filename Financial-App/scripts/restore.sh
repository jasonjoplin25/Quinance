#!/bin/bash

# Financial AI App Restore Script
# This script restores database from backup files

set -e

# Configuration
DB_HOST=${DB_HOST:-localhost}
DB_NAME=${DB_NAME:-financial_ai_production}
DB_USER=${DB_USER:-financial_user}
DB_PASSWORD=${DB_PASSWORD}
BACKUP_DIR="/backups"
S3_BUCKET=${S3_BUCKET}

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

# Usage function
usage() {
    echo "Usage: $0 [OPTIONS]"
    echo "Options:"
    echo "  -f, --file FILE         Restore from local backup file"
    echo "  -s, --s3-key KEY        Restore from S3 backup (specify S3 key)"
    echo "  -l, --list              List available backups"
    echo "  -d, --database NAME     Target database name (default: $DB_NAME)"
    echo "  --force                 Force restore without confirmation"
    echo "  -h, --help              Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 -f /backups/financial_ai_backup_20231201_120000.sql.gz"
    echo "  $0 -s database-backups/financial_ai_backup_20231201_120000.sql.gz"
    echo "  $0 -l"
    exit 1
}

# Check if required environment variables are set
check_env() {
    if [ -z "$DB_PASSWORD" ]; then
        log "ERROR: DB_PASSWORD environment variable is not set"
        exit 1
    fi
}

# List available backups
list_backups() {
    log "Local backups in $BACKUP_DIR:"
    ls -la $BACKUP_DIR/financial_ai_backup_*.sql.gz 2>/dev/null || log "No local backups found"
    
    if [ -n "$S3_BUCKET" ]; then
        log "S3 backups in bucket $S3_BUCKET:"
        aws s3 ls s3://$S3_BUCKET/database-backups/ || log "No S3 backups found or AWS CLI not configured"
    fi
}

# Download backup from S3
download_from_s3() {
    local s3_key=$1
    local local_file="$BACKUP_DIR/$(basename $s3_key)"
    
    log "Downloading backup from S3: $s3_key"
    
    aws s3 cp s3://$S3_BUCKET/$s3_key $local_file
    
    if [ $? -eq 0 ]; then
        log "Backup downloaded successfully: $local_file"
        echo $local_file
    else
        log "ERROR: Failed to download backup from S3"
        exit 1
    fi
}

# Verify backup file
verify_backup() {
    local backup_file=$1
    
    log "Verifying backup file: $backup_file"
    
    if [ ! -f "$backup_file" ]; then
        log "ERROR: Backup file not found: $backup_file"
        exit 1
    fi
    
    # Test if the compressed file is valid
    if [[ $backup_file == *.gz ]]; then
        gunzip -t $backup_file
        if [ $? -ne 0 ]; then
            log "ERROR: Backup file is corrupted"
            exit 1
        fi
    fi
    
    log "Backup file verification successful"
}

# Create database if it doesn't exist
create_database() {
    local db_name=$1
    
    export PGPASSWORD=$DB_PASSWORD
    
    # Check if database exists
    if psql -h $DB_HOST -U $DB_USER -lqt | cut -d \| -f 1 | grep -qw $db_name; then
        log "Database $db_name already exists"
    else
        log "Creating database: $db_name"
        createdb -h $DB_HOST -U $DB_USER $db_name
    fi
}

# Restore database
restore_database() {
    local backup_file=$1
    local db_name=$2
    
    log "Starting database restore to $db_name from $backup_file"
    
    export PGPASSWORD=$DB_PASSWORD
    
    # If it's a compressed file, decompress it first
    if [[ $backup_file == *.gz ]]; then
        log "Decompressing backup file"
        local decompressed_file="${backup_file%.gz}"
        gunzip -c $backup_file > $decompressed_file
        backup_file=$decompressed_file
    fi
    
    # Create database if it doesn't exist
    create_database $db_name
    
    # Drop existing connections to the database
    log "Terminating existing connections to $db_name"
    psql -h $DB_HOST -U $DB_USER -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$db_name' AND pid <> pg_backend_pid();" || true
    
    # Restore database
    log "Restoring database from backup"
    pg_restore -h $DB_HOST -U $DB_USER -d $db_name \
        --verbose \
        --clean \
        --no-password \
        --if-exists \
        $backup_file
    
    if [ $? -eq 0 ]; then
        log "Database restore completed successfully"
    else
        log "ERROR: Database restore failed"
        exit 1
    fi
    
    # Clean up decompressed file if we created it
    if [[ $1 == *.gz ]] && [ -f "${1%.gz}" ]; then
        rm "${1%.gz}"
    fi
}

# Confirmation prompt
confirm_restore() {
    local backup_file=$1
    local db_name=$2
    
    if [ "$FORCE_RESTORE" != "true" ]; then
        echo ""
        echo "WARNING: This will completely replace the database '$db_name'"
        echo "Backup file: $backup_file"
        echo "Target database: $db_name"
        echo ""
        read -p "Are you sure you want to continue? (yes/no): " confirmation
        
        if [ "$confirmation" != "yes" ]; then
            log "Restore cancelled by user"
            exit 0
        fi
    fi
}

# Main execution
main() {
    local backup_file=""
    local s3_key=""
    local target_db=$DB_NAME
    local list_only=false
    
    # Parse command line arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            -f|--file)
                backup_file="$2"
                shift 2
                ;;
            -s|--s3-key)
                s3_key="$2"
                shift 2
                ;;
            -l|--list)
                list_only=true
                shift
                ;;
            -d|--database)
                target_db="$2"
                shift 2
                ;;
            --force)
                FORCE_RESTORE=true
                shift
                ;;
            -h|--help)
                usage
                ;;
            *)
                echo "Unknown option: $1"
                usage
                ;;
        esac
    done
    
    check_env
    
    if [ "$list_only" = true ]; then
        list_backups
        exit 0
    fi
    
    # Determine backup file
    if [ -n "$s3_key" ]; then
        if [ -z "$S3_BUCKET" ]; then
            log "ERROR: S3_BUCKET environment variable is not set"
            exit 1
        fi
        backup_file=$(download_from_s3 "$s3_key")
    elif [ -z "$backup_file" ]; then
        log "ERROR: No backup file specified"
        usage
    fi
    
    verify_backup "$backup_file"
    confirm_restore "$backup_file" "$target_db"
    restore_database "$backup_file" "$target_db"
    
    log "Restore process completed successfully"
}

# Run main function
main "$@"