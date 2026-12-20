#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
python3 -c 'import playwright.sync_api' || { echo 'Install Python Playwright and its Chromium browser in Ubuntu.'; exit 1; }
export DEMO_OUTPUT=$(mktemp -d "$PWD/fabric/two-org/run.XXXXXX")
echo "Private test log and screenshots in $DEMO_OUTPUT"
setsid bash fabric/two-org/run.sh --pg-demo >"$DEMO_OUTPUT/startup.log" 2>&1 &
lab=$!
trap 'kill -TERM -- "-$lab" 2>/dev/null || true; wait "$lab" 2>/dev/null || true' EXIT
for n in {1..180};do
  kill -0 "$lab" 2>/dev/null || { echo "Startup stopped. Review the private log."; exit 1; }
  if curl -s --max-time 2 http://127.0.0.1:5000/ >/dev/null && curl -fs --max-time 2 http://127.0.0.1:5173/ >/dev/null && grep -q '^Temporary reviewer login:' "$DEMO_OUTPUT/startup.log";then break;fi
  sleep 1
done
DEMO_REVIEW_PASSWORD=$(awk '/^Temporary reviewer login:/{print $NF}' "$DEMO_OUTPUT/startup.log")
test -n "$DEMO_REVIEW_PASSWORD"
export DEMO_REVIEW_PASSWORD
python3 server/scripts/browser-demo.py | tee "$DEMO_OUTPUT/receipts.txt"
