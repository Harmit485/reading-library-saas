#!/usr/bin/env bash
# Nightly MongoDB backup → S3-compatible object storage (Cloudflare R2 in prod,
# MinIO locally). Dumps every service database, compresses, uploads with a
# date-stamped key, and prunes old local copies. Wire it to cron on the VM:
#
#   0 2 * * *  /opt/reading-library/deploy/backup/mongo-backup.sh >> /var/log/mongo-backup.log 2>&1
#
# Required env (source /opt/reading-library/.env before running, or set here):
#   MONGO_URI          full mongodump URI (mongodb://user:pass@host:27017/?authSource=admin)
#   BACKUP_BUCKET      target bucket, e.g. libraryapp-backups
#   S3_ENDPOINT        e.g. https://<accountid>.r2.cloudflarestorage.com
#   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY   R2 credentials
#   LOCAL_RETENTION_DAYS   local dumps to keep (default 3; remote lifecycle handles the rest)
set -euo pipefail

: "${MONGO_URI:?set MONGO_URI}"
: "${BACKUP_BUCKET:?set BACKUP_BUCKET}"
: "${S3_ENDPOINT:?set S3_ENDPOINT}"
LOCAL_RETENTION_DAYS="${LOCAL_RETENTION_DAYS:-3}"
WORKDIR="${BACKUP_WORKDIR:-/var/backups/reading-library}"
STAMP="$(date +%Y-%m-%d_%H%M%S)"
ARCHIVE="${WORKDIR}/mongo-${STAMP}.archive.gz"

mkdir -p "$WORKDIR"

echo "[$(date -Is)] Dumping all databases → ${ARCHIVE}"
# --archive + --gzip dumps every db (per-service dbs included) into one stream.
mongodump --uri="$MONGO_URI" --archive="$ARCHIVE" --gzip

echo "[$(date -Is)] Uploading to s3://${BACKUP_BUCKET}/mongo/${STAMP}.archive.gz"
aws --endpoint-url "$S3_ENDPOINT" s3 cp "$ARCHIVE" \
    "s3://${BACKUP_BUCKET}/mongo/${STAMP}.archive.gz"

echo "[$(date -Is)] Pruning local dumps older than ${LOCAL_RETENTION_DAYS} days"
find "$WORKDIR" -name 'mongo-*.archive.gz' -mtime "+${LOCAL_RETENTION_DAYS}" -delete

echo "[$(date -Is)] Backup complete: ${STAMP}"
