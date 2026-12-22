#!/usr/bin/env bash
# Checks key matching, restore-keys order, branch scoping, read-only tokens, lookup-only and never-fail behaviour through dist/ against a real cache server with token validation off.
# Usage: scripts/semantics.sh [server-url]   (default http://127.0.0.1:3000)
set -uo pipefail
URL="${1:-http://127.0.0.1:3000}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
FAILS=0
RUN="s$$-$RANDOM"

b64() { printf '%s' "$1" | base64 | tr -d '=\n' | tr '/+' '_-'; }
token() { # token <repository_id> <ac-json>
  b64 '{"alg":"HS256","typ":"JWT"}'; printf .; b64 "{\"ac\":$(printf '%s' "$2" | node -p 'JSON.stringify(require("fs").readFileSync(0,"utf8"))'),\"repository_id\":\"$1\",\"iss\":\"x\",\"exp\":4102444800}"; printf .c2ln
}
MAIN_AC='[{"Scope":"refs/heads/main","Permission":3}]'
FEATURE_AC='[{"Scope":"refs/heads/feature","Permission":3},{"Scope":"refs/heads/main","Permission":1}]'
FORK_AC='[{"Scope":"refs/pull/7/merge","Permission":1},{"Scope":"refs/heads/main","Permission":1}]'

# step <name> <ref> <ac> <entry> <key> [restore-keys] [extra env...]; sets OUT_hit, OUT_matched, CODE, LOG
step() {
  local ref="$2" ac="$3" entry="$4" key="$5" rk="${6:-}"; shift 6 || shift $#
  local d="$WORK/$RANDOM"; mkdir -p "$d/ws" "$d/tmp"
  LOG="$(env GITHUB_WORKSPACE="$d/ws" GITHUB_EVENT_NAME=push GITHUB_REF="$ref" RUNNER_OS=Linux RUNNER_TEMP="$d/tmp" ACTIONS_RUNTIME_TOKEN="$(token 42 "$ac")" \
    VMAREA_CACHE_URL="${CACHE_URL_OVERRIDE:-$URL}" STATE_CACHE_KEY="${STATE_KEY:-}" STATE_CACHE_RESULT="${STATE_RESULT:-}" \
    INPUT_PATH="$WORK/data" INPUT_KEY="$key" "INPUT_RESTORE-KEYS=$rk" "INPUT_FAIL-ON-CACHE-MISS=${FAIL_MISS:-false}" "INPUT_LOOKUP-ONLY=${LOOKUP:-false}" "$@" \
    node "$ROOT/dist/$entry/index.js" 2>&1)"
  CODE=$?
  OUT_hit="$(sed -n 's/^::set-output name=cache-hit:://p' <<<"$LOG" | tail -1)"
  OUT_matched="$(sed -n 's/^::set-output name=cache-matched-key:://p' <<<"$LOG" | tail -1)"
}
expect() { # expect <description> <condition-result: 0 true>
  if [[ "$2" == 0 ]]; then echo "ok   $1"; else echo "FAIL $1"; echo "$LOG" | tail -5 | sed 's/^/       /'; FAILS=$((FAILS + 1)); fi
}
fresh_data() { rm -rf "$WORK/data"; mkdir -p "$WORK/data"; echo "$1" > "$WORK/data/f.txt"; }
saved() { grep -q "Cache saved" <<<"$LOG"; }

K="$RUN-k"
fresh_data one
step miss refs/heads/main "$MAIN_AC" restore "$K-1"; expect "miss exits 0" "$((CODE != 0))"; expect "miss leaves cache-hit unset" "$([[ -z "$OUT_hit" ]] && echo 0 || echo 1)"
step save refs/heads/main "$MAIN_AC" save-only "$K-1"; expect "save-only stores the entry" "$(saved && echo 0 || echo 1)"
rm -rf "$WORK/data"
step hit refs/heads/main "$MAIN_AC" restore-only "$K-1"; expect "exact key hits, cache-hit=true" "$([[ "$OUT_hit" == true && "$OUT_matched" == "$K-1" ]] && echo 0 || echo 1)"; expect "restored content is intact" "$([[ "$(cat "$WORK/data/f.txt" 2>/dev/null)" == one ]] && echo 0 || echo 1)"
STATE_KEY="$K-1" STATE_RESULT="$K-1" step nosave refs/heads/main "$MAIN_AC" save "$K-1"; expect "post step does not save after an exact hit" "$(grep -q 'not saving cache' <<<"$LOG" && echo 0 || echo 1)"

fresh_data two; step save2 refs/heads/main "$MAIN_AC" save-only "$K-p-1"
sleep 1; fresh_data three; step save3 refs/heads/main "$MAIN_AC" save-only "$K-p-2"
rm -rf "$WORK/data"
step prefix refs/heads/main "$MAIN_AC" restore-only "$K-p-3" "$K-zzz-
$K-p-"; expect "restore-keys prefix picks the most recent entry, cache-hit=false" "$([[ "$OUT_hit" == false && "$OUT_matched" == "$K-p-2" ]] && echo 0 || echo 1)"
rm -rf "$WORK/data"
step order refs/heads/main "$MAIN_AC" restore-only "$K-q-3" "$K-p-1
$K-p-"; expect "restore-keys are tried in the order given (exact restore key before a newer prefix)" "$([[ "$OUT_matched" == "$K-p-1" ]] && echo 0 || echo 1)"
rm -rf "$WORK/data"
step caseins refs/heads/main "$MAIN_AC" restore-only "$(tr a-z A-Z <<<"$K")-1"; expect "keys are case sensitive (upper-case key misses)" "$([[ -z "$OUT_matched" ]] && echo 0 || echo 1)"

fresh_data feat
step featread refs/heads/feature "$FEATURE_AC" restore "$K-1"; expect "a feature branch reads the default branch's entry" "$([[ "$OUT_hit" == true ]] && echo 0 || echo 1)"
fresh_data own; step featsave refs/heads/feature "$FEATURE_AC" save-only "$K-feature"; expect "a feature branch saves in its own scope" "$(saved && echo 0 || echo 1)"
rm -rf "$WORK/data"
step mainsees refs/heads/main "$MAIN_AC" restore "$K-feature"; expect "main cannot see the feature branch's entry" "$([[ -z "$OUT_matched" ]] && echo 0 || echo 1)"
fresh_data fork; step forksave refs/pull/7/merge "$FORK_AC" save-only "$K-fork"; expect "a read-only token cannot save, and the step still exits 0" "$([[ $CODE == 0 ]] && ! saved && echo 0 || echo 1)"

rm -rf "$WORK/data"
LOOKUP=true step lookup refs/heads/main "$MAIN_AC" restore "$K-1"; expect "lookup-only reports a hit without downloading" "$([[ "$OUT_hit" == true && ! -e "$WORK/data/f.txt" ]] && echo 0 || echo 1)"
FAIL_MISS=true step failmiss refs/heads/main "$MAIN_AC" restore "$K-never"; expect "fail-on-cache-miss fails the step on a miss" "$((CODE == 0))"

CACHE_URL_OVERRIDE="http://127.0.0.1:9" step down refs/heads/main "$MAIN_AC" restore "$K-1"; expect "an unreachable cache server does not fail restore" "$([[ $CODE == 0 ]] && echo 0 || echo 1)"
fresh_data x; CACHE_URL_OVERRIDE="http://127.0.0.1:9" step downsave refs/heads/main "$MAIN_AC" save-only "$K-down"; expect "an unreachable cache server does not fail save" "$([[ $CODE == 0 ]] && echo 0 || echo 1)"
CACHE_URL_OVERRIDE="http://127.0.0.1:9" step downsave2 refs/heads/main "$MAIN_AC" save "$K-down"; expect "an unreachable cache server does not fail the post step" "$([[ $CODE == 0 ]] && echo 0 || echo 1)"
step missingpath refs/heads/main "$MAIN_AC" save-only "$K-nopath" "" INPUT_PATH="$WORK/does-not-exist/*"; expect "saving a path that does not exist warns and exits 0" "$([[ $CODE == 0 ]] && echo 0 || echo 1)"
step longkey refs/heads/main "$MAIN_AC" restore "$(head -c 600 /dev/zero | tr '\0' k)"; echo "info key longer than 512 characters: exit $CODE ($(grep -o 'Key Validation Error[^:]*' <<<"$LOG" | head -1))"

[[ $FAILS == 0 ]] && echo "semantics ok" || { echo "$FAILS check(s) failed"; exit 1; }
