#!/bin/bash

# 🛡️ LNMIIT Lost & Found - Automated DB Backup Script
# This script performs a full SQL dump and prepares the environment for 
# Point-in-Time Recovery (PITR) as defined in the DR Strategy.

set -e

# Load environment variables
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
BACKEND_DIR="$DIR/.."
if [ -f "$BACKEND_DIR/.env" ]; then
    # Extract DATABASE_URL directly to avoid 'source' issues with special chars
    DATABASE_URL=$(grep '^DATABASE_URL=' "$BACKEND_DIR/.env" | cut -d '=' -f2- | sed "s/^'//;s/'$//;s/^\"//;s/\"$//")
    export DATABASE_URL
fi

# Configuration
BACKUP_DIR="${BACKUP_PATH:-$BACKEND_DIR/backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DB_NAME=$(echo $DATABASE_URL | sed -E 's/.*\/([^?]+).*/\1/')
FILENAME="$BACKUP_DIR/${DB_NAME}_backup_$TIMESTAMP.sql.gz"

# Create backup directory if not exists
mkdir -p "$BACKUP_DIR"

echo "🚀 Starting backup for database: $DB_NAME..."

# Execute pg_dump
# We use -Fc (custom format) for faster restores or plain gzip for portability
pg_dump "$DATABASE_URL" | gzip > "$FILENAME"

echo "✅ Backup completed: $FILENAME"

# 🗑️ Retention Policy: Remove backups older than 7 days
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +7 -delete

echo "🧹 Retention cleanup complete."

# 📡 Optional: Sync to Cloud Storage (S3/GCS)
# if command -v aws &> /dev/null; then
#   aws s3 cp "$FILENAME" "s3://your-bucket-name/backups/"
# fi
