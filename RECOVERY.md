# Disaster Recovery & Backup Procedures

This document outlines the strategy for backing up and restoring the LNMIIT Lost & Found production system.

## 1. Automated Backups
Backups are handled by the `backend/scripts/backup.sh` script, which runs a `pg_dump` of the PostgreSQL database.

- **Schedule**: Daily at 02:00 AM (configured via Cron or Kubernetes CronJob).
- **Retention**: Local backups are kept for 7 days.
- **Offsite Storage**: Backups should be synced to S3/GCS using the commented-out logic in the script.

## 2. Manual Backup
To trigger a manual backup:
```bash
cd backend
./scripts/backup.sh
```

## 3. Restoration Procedure
In the event of data loss or corruption, follow these steps:

### Step 1: Identify the Backup
Find the latest healthy backup in the `backups/` directory:
```bash
ls -lh backend/backups/
```

### Step 2: Stop the Application
Stop all services to prevent data inconsistency during restoration.
```bash
docker compose down
```

### Step 3: Restore the Database
You can restore using the following command (assuming a `.sql.gz` file):
```bash
gunzip -c backend/backups/lnm_lostandfound_backup_YYYYMMDD_HHMMSS.sql.gz | psql $DATABASE_URL
```
*Note: Ensure the target database is empty or drop the existing schema first if necessary.*

### Step 4: Verify Integrity
Run the DB integrity check script:
```bash
cd backend
npm run test:integration
```

### Step 5: Restart Services
```bash
docker compose up -d
```

## 4. Disaster Recovery (DR) Tiers
- **RTO (Recovery Time Objective)**: 15 minutes (time to restore from latest backup).
- **RPO (Recovery Point Objective)**: 24 hours (maximum data loss since last backup).
