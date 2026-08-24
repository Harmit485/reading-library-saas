#!/usr/bin/env bash
# Restore a MongoDB backup produced by mongo-backup.sh. Pulls the archive from
# object storage (or takes a local path) and restores it. Run a restore drill
# monthly against a throwaway target so you know this works BEFORE an incident.
#
#   # restore a specific remote backup into a fresh Mongo:
#   BACKUP_KEY=mongo/2026-07-05_020000.archive.gz ./mongo-restore.sh
#
#   # or restore from a local archive:
#   ./mongo-restore.sh /var/backups/reading-library/mongo-2026-07-05_020000.archive.gz
#
# Required env: MONGO_URI (target), and for remote pulls BACKUP_BUCKET + S3_ENDPOINT
# + AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY. Add --drop by setting DROP=1 to
# replace existing collections (DANGEROUS — omit for restore-into-empty).
set -euo pipefail

: "${MONGO_URI:?set MONGO_URI}"
LOCAL_ARCHIVE="${1:-}"

if [[ -z "$LOCAL_ARCHIVE" ]]; then
    : "${BACKUP_KEY:?set BACKUP_KEY or pass a local archive path}"
    : "${BACKUP_BUCKET:?set BACKUP_BUCKET}"
    : "${S3_ENDPOINT:?set S3_ENDPOINT}"
    LOCAL_ARCHIVE="/tmp/$(basename "$BACKUP_KEY")"
    echo "[$(date -Is)] Downloading s3://${BACKUP_BUCKET}/${BACKUP_KEY}"
    aws --endpoint-url "$S3_ENDPOINT" s3 cp "s3://${BACKUP_BUCKET}/${BACKUP_KEY}" "$LOCAL_ARCHIVE"
fi

DROP_FLAG=""
[[ "${DROP:-0}" == "1" ]] && DROP_FLAG="--drop"

echo "[$(date -Is)] Restoring ${LOCAL_ARCHIVE} → target ${DROP_FLAG:+(with --drop)}"
mongorestore --uri="$MONGO_URI" --archive="$LOCAL_ARCHIVE" --gzip $DROP_FLAG

echo "[$(date -Is)] Restore complete"
