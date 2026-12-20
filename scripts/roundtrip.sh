#!/usr/bin/env bash
# Save then restore through dist/ against a local cache server started with token validation off.
# Usage: scripts/roundtrip.sh [server-url]   (default http://127.0.0.1:3000)
set -euo pipefail
URL="${1:-http://127.0.0.1:3000}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

b64() { printf '%s' "$1" | base64 | tr -d '=\n' | tr '/+' '_-'; }
AC='[{"Scope":"refs/heads/main","Permission":3}]'
TOKEN="$(b64 '{"alg":"HS256","typ":"JWT"}').$(b64 "{\"ac\":$(printf '%s' "$AC" | node -p 'JSON.stringify(require("fs").readFileSync(0,"utf8"))'),\"repository_id\":\"42\",\"iss\":\"x\",\"exp\":4102444800}").c2ln"

export GITHUB_WORKSPACE="$WORK/ws" GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main
export RUNNER_OS=Linux RUNNER_TEMP="$WORK/tmp" ACTIONS_RUNTIME_TOKEN="$TOKEN" VMAREA_CACHE_URL="$URL"
export INPUT_PATH="$WORK/ws/data" INPUT_KEY="roundtrip-$$"
mkdir -p "$GITHUB_WORKSPACE/data" "$RUNNER_TEMP"
head -c 3000000 /dev/urandom > "$WORK/ws/data/blob.bin"
SUM="$(sha256sum "$WORK/ws/data/blob.bin" | cut -d' ' -f1)"

node "$ROOT/dist/save-only/index.js"
rm -rf "$WORK/ws/data"
node "$ROOT/dist/restore-only/index.js"
test "$(sha256sum "$WORK/ws/data/blob.bin" | cut -d' ' -f1)" = "$SUM"
echo "roundtrip ok"
