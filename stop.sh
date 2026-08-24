#!/usr/bin/env bash
#
# stop.sh — stop the ENTIRE Reading Library stack in one place:
# the four JVM services + frontend, the datastores (Mongo/Redis/Redpanda/MinIO),
# and the optional observability stack (Prometheus/Loki/Grafana).
#
# Data volumes are kept, so `./run.sh up` afterwards brings everything back with
# your data intact. This is just a thin wrapper around `./run.sh down --all`.
#
#   ./stop.sh          # stop everything (app + datastores + observability)
#   ./stop.sh --app     # stop only the app, leave datastores + observability up
#
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

case "${1:-}" in
  --app) exec "$ROOT/run.sh" down ;;      # app only (datastores stay up)
  "")    exec "$ROOT/run.sh" down --all ;; # everything
  *)     echo "usage: ./stop.sh [--app]" >&2; exit 1 ;;
esac
