#!/usr/bin/env bash
#
# run.sh — one place to run the whole Reading Library stack locally.
#
#   ./run.sh up            # infra + 4 services + frontend (the default)
#   ./run.sh down          # stop services + frontend (leave infra + data up)
#   ./run.sh down --infra  # also stop the datastores (volumes are kept)
#   ./run.sh down --all    # stop EVERYTHING: app + datastores + observability
#   ./run.sh stop          # alias for 'down --all' (see also ./stop.sh)
#   ./run.sh restart       # down (keep infra) then up
#   ./run.sh status        # what's listening on which port
#   ./run.sh logs [name]   # tail a log (gateway|service-core|…|frontend); no arg = list
#   ./run.sh infra         # just the datastores (Mongo/Redis/Redpanda/MinIO)
#   ./run.sh backend       # just the four JVM services
#   ./run.sh frontend      # just the Vite dev server
#   ./run.sh obs up|down   # the Prometheus/Loki/Grafana observability stack
#   ./run.sh smoke         # run the Playwright end-to-end smoke test
#   ./run.sh build         # compile the backend (no run)
#
# Handles the two local gotchas automatically: it runs Gradle under JDK 21
# (the wrapper can't run on the machine's default JDK), and it exports the
# secrets from .env into the services' environment (Spring doesn't read .env).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
RUN_DIR="$ROOT/.run"
LOG_DIR="$RUN_DIR/logs"
mkdir -p "$LOG_DIR"

# Services in start order (datastore-dependent first, gateway last so its
# downstreams are reachable). Kept as an indexed array + a case-based port map
# so this runs on macOS's stock bash 3.2 (no associative arrays).
SERVICES=(service-core service-notifications service-analytics gateway)
FRONTEND_PORT=5173

port_of() {
  case "$1" in
    service-core)          echo 8081 ;;
    service-notifications) echo 8082 ;;
    service-analytics)     echo 8083 ;;
    gateway)               echo 8080 ;;
    *)                     echo 0 ;;
  esac
}

bold() { printf '\033[1m%s\033[0m\n' "$*"; }
info() { printf '  \033[36m•\033[0m %s\n' "$*"; }
ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
die()  { printf '  \033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# --- JDK 21 --------------------------------------------------------------------
# The Gradle 8.12 wrapper can't run on the machine's default JDK; force 21.
ensure_java() {
  if [[ -n "${JAVA_HOME:-}" && -x "${JAVA_HOME:-}/bin/java" ]] \
       && "$JAVA_HOME/bin/java" -version 2>&1 | grep -q '"21'; then return; fi
  if [[ -x /usr/libexec/java_home ]]; then
    local jh; jh="$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
    [[ -n "$jh" ]] && { export JAVA_HOME="$jh"; return; }
  fi
  local c
  for c in /opt/homebrew/Cellar/openjdk@21/*/libexec/openjdk.jdk/Contents/Home \
           /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home \
           /usr/lib/jvm/java-21-openjdk*; do
    [[ -x "$c/bin/java" ]] && { export JAVA_HOME="$c"; return; }
  done
  die "JDK 21 not found. Install it: brew install openjdk@21"
}

# --- .env ----------------------------------------------------------------------
# Export .env so the services pick up JWT_SECRET, AADHAAR_ENC_KEY, etc., and so
# docker compose sees the Mongo/MinIO credentials. SPRING_DATA_MONGODB_URI is
# unset again because it is service-core-specific — each service must fall back
# to its own application.yml default (per-service database).
load_env() {
  if [[ -f "$ROOT/.env" ]]; then
    set -a; # shellcheck disable=SC1091
    source "$ROOT/.env"; set +a
    unset SPRING_DATA_MONGODB_URI || true
  fi
}

port_up() { lsof -ti "tcp:$1" >/dev/null 2>&1; }

wait_for_log() { # <logfile> <needle> <timeout-secs> <name>
  local file="$1" needle="$2" timeout="$3" name="$4" i=0
  while (( i < timeout )); do
    grep -q "$needle" "$file" 2>/dev/null && { ok "$name is up"; return 0; }
    if grep -qE "APPLICATION FAILED TO START|BUILD FAILED" "$file" 2>/dev/null; then
      die "$name failed to start — see $file"
    fi
    sleep 1; ((i++))
  done
  die "$name did not start within ${timeout}s — see $file"
}

# --- infra ---------------------------------------------------------------------
infra_up() {
  bold "Datastores (Mongo · Redis · Redpanda · MinIO)"
  # COMPOSE_IGNORE_ORPHANS: the optional observability stack lives in the same
  # compose project; without this, the base `up` warns about it as "orphans".
  ( cd "$ROOT" && COMPOSE_IGNORE_ORPHANS=1 docker compose up -d --wait --wait-timeout 120 ) \
    && ok "infra healthy" || die "docker compose failed"
}

# --- backend -------------------------------------------------------------------
service_up() { # <name>
  local name="$1" port log="$LOG_DIR/$1.log"; port="$(port_of "$1")"
  if port_up "$port"; then ok "$name already listening on :$port"; return; fi
  info "starting $name (:$port) — logs → $log"
  ( cd "$BACKEND" && nohup ./gradlew ":$name:bootRun" > "$log" 2>&1 & echo $! > "$RUN_DIR/$name.pid" )
  wait_for_log "$log" "Started .*Application" 180 "$name"
}

backend_up() {
  bold "Backend services (JDK 21: $JAVA_HOME)"
  local name
  for name in "${SERVICES[@]}"; do service_up "$name"; done
}

# --- frontend ------------------------------------------------------------------
frontend_up() {
  bold "Frontend (Vite → proxies /api to the gateway)"
  if port_up "$FRONTEND_PORT"; then ok "frontend already on :$FRONTEND_PORT"; return; fi
  command -v pnpm >/dev/null || die "pnpm not found — install it: npm i -g pnpm"
  [[ -d "$FRONTEND/node_modules" ]] || ( cd "$FRONTEND" && info "pnpm install…" && pnpm install )
  local log="$LOG_DIR/frontend.log"
  info "starting frontend (:$FRONTEND_PORT) — logs → $log"
  ( cd "$FRONTEND" && nohup pnpm dev > "$log" 2>&1 & echo $! > "$RUN_DIR/frontend.pid" )
  wait_for_log "$log" "Local:.*http" 60 "frontend"
}

# --- teardown ------------------------------------------------------------------
stop_one() { # <name>
  local name="$1" pidf="$RUN_DIR/$name.pid"
  if [[ -f "$pidf" ]]; then
    local pid; pid="$(cat "$pidf")"
    # Kill the whole process group — Gradle bootRun forks a JVM child.
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    rm -f "$pidf"
  fi
}

down() {
  local scope="${1:-}"
  bold "Stopping services + frontend"
  local name
  for name in "${SERVICES[@]}" frontend; do stop_one "$name"; done
  # Belt-and-braces: catch anything started outside this script (e.g. a prior
  # session, or a bare `gradlew bootRun`). Covers the Gradle launcher AND the
  # forked JVM, whose command line is the app main class, not "gradlew".
  pkill -f 'gradlew :.*:bootRun'          2>/dev/null || true
  pkill -f 'CoreServiceApplication'       2>/dev/null || true
  pkill -f 'NotificationServiceApplication' 2>/dev/null || true
  pkill -f 'AnalyticsServiceApplication'  2>/dev/null || true
  pkill -f 'GatewayApplication'           2>/dev/null || true
  # Wait for the JVMs to release their ports (graceful shutdown takes a moment),
  # then hard-reap anything still holding a known port — the surest fallback,
  # independent of how the process was named/launched — so a following
  # `up`/`restart` never mistakes a dying service for a live one.
  local p i
  for name in "${SERVICES[@]}"; do
    p="$(port_of "$name")"; i=0
    while port_up "$p" && (( i < 15 )); do sleep 1; ((i++)); done
    if port_up "$p"; then
      lsof -ti "tcp:$p" 2>/dev/null | xargs kill -9 2>/dev/null || true
      warn "$name (:$p) force-killed"
    fi
  done
  ok "app stopped"

  if [[ "$scope" == "--infra" || "$scope" == "--all" ]]; then
    bold "Stopping datastores (volumes kept)"
    ( cd "$ROOT" && docker compose down )
    ok "infra stopped"
  else
    info "datastores left running — './run.sh down --infra' to stop them too"
  fi

  if [[ "$scope" == "--all" ]]; then
    bold "Stopping observability stack"
    ( cd "$ROOT" && docker compose -f docker-compose.observability.yml down 2>/dev/null ) || true
    ok "observability stopped"
  fi
}

# --- status / logs -------------------------------------------------------------
status() {
  bold "Status"
  local name p
  for name in "${SERVICES[@]}"; do
    p="$(port_of "$name")"
    if port_up "$p"; then ok "$name  :$p"; else warn "$name  :$p (down)"; fi
  done
  if port_up "$FRONTEND_PORT"; then ok "frontend  :$FRONTEND_PORT"; else warn "frontend  :$FRONTEND_PORT (down)"; fi
  printf '  ---\n'
  ( cd "$ROOT" && docker compose ps --format 'table {{.Service}}\t{{.Status}}' 2>/dev/null ) || true
}

logs() {
  local name="${1:-}"
  if [[ -z "$name" ]]; then
    bold "Available logs (pass one to tail it):"; ls -1 "$LOG_DIR" 2>/dev/null | sed 's/^/  /'; return
  fi
  local f="$LOG_DIR/$name.log"; [[ -f "$f" ]] || die "no log for '$name' — try: ./run.sh logs"
  tail -f "$f"
}

# --- observability / smoke -----------------------------------------------------
obs() {
  case "${1:-up}" in
    up)   ( cd "$ROOT" && docker compose -f docker-compose.observability.yml up -d )
          ok "Grafana → http://localhost:3000 (admin/admin) · Prometheus → http://localhost:9091" ;;
    down) ( cd "$ROOT" && docker compose -f docker-compose.observability.yml down ) ;;
    *)    die "usage: ./run.sh obs [up|down]" ;;
  esac
}

smoke() {
  port_up "$FRONTEND_PORT" || die "frontend not running — './run.sh up' first"
  port_up 8080 || die "gateway not running — './run.sh up' first"
  ( cd "$FRONTEND" && pnpm exec playwright test )
}

# --- main ----------------------------------------------------------------------
case "${1:-up}" in
  up)
    load_env; ensure_java
    infra_up; backend_up; frontend_up
    bold "Ready"
    ok "app        → http://localhost:$FRONTEND_PORT"
    ok "gateway    → http://localhost:8080"
    info "super-admin: admin@libraryapp.com / changeme-superadmin"
    info "logs: ./run.sh logs <name>   ·   stop: ./run.sh down"
    ;;
  infra)    load_env; infra_up ;;
  backend)  load_env; ensure_java; backend_up ;;
  frontend) frontend_up ;;
  build)    ensure_java; ( cd "$BACKEND" && ./gradlew compileJava ) ;;
  restart)  down; load_env; ensure_java; infra_up; backend_up; frontend_up; status ;;
  down)     down "${2:-}" ;;
  stop)     down --all ;;
  status)   status ;;
  logs)     logs "${2:-}" ;;
  obs)      obs "${2:-up}" ;;
  smoke)    smoke ;;
  *) sed -n '2,30p' "$0"; exit 1 ;;
esac
