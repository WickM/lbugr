#!/usr/bin/env bash
# E2E runner (bash -- PRIMARY on this host):
# GPO/AppLocker enforces the Machine execution policy, which blocks .ps1 even
# with -ExecutionPolicy Bypass. Bash (git-bash) is the runner of record on
# Windows here; run_e2e.ps1 exists for non-GPO Windows hosts.
#
# Starts the fixture app (seeded in-memory LadybugDB + graph viewer on port
# 3987), waits for the port, runs the Playwright suite, stops the app.
#
#   bash tests/playwright/run_e2e.sh        (full E2E)
#   LBUGR_E2E=true testthat::test_local()   (same, via the testthat hook)
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1   # repo root
mkdir -p tmp

PLAYWRIGHT_DIR="tests/playwright"
PORT=3987
BASE="http://127.0.0.1:$PORT"

# 1) npm deps (idempotent)
if [ ! -d "$PLAYWRIGHT_DIR/node_modules" ]; then
  (cd "$PLAYWRIGHT_DIR" && npm install --no-audit --no-fund) || exit 1
fi

# 2) start the fixture app
Rscript "$PLAYWRIGHT_DIR/seed_e2e_db.R" > tmp/e2e_app.log 2>&1 &
APP_PID=$!

# 3) wait for the port (up to 120 s)
up=0
for _ in $(seq 1 120); do
  sleep 1
  if curl -s -o /dev/null "$BASE/"; then up=1; break; fi
done
if [ "$up" != "1" ]; then
  kill "$APP_PID" 2>/dev/null
  echo "fixture app did not come up on $BASE (see tmp/e2e_app.log)" >&2
  exit 1
fi

# 4) run the Playwright suite
export SHINY_URL="$BASE"
( cd "$PLAYWRIGHT_DIR" && npm test )
code=$?

# 5) stop the fixture app
kill "$APP_PID" 2>/dev/null
exit $code
