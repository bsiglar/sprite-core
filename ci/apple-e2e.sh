#!/usr/bin/env bash
# Runs a command with OPENCOMS_LINK set to the pairing code of a real relay and a real `opencoms`, both started here,
# with the agent that repeats what it hears. Needs Node and pnpm, no account.
#   ci/apple-e2e.sh swift test --package-path apps/apple/OpenComsKit --filter RealComputerProgram
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
pnpm() { npx -y pnpm@9.15.0 "$@"; }
[ -d node_modules ] || pnpm install --frozen-lockfile
# Its own process group, so that everything it started ends with it.
set -m
tail -f /dev/null | OPENCOMS_HOME="$tmp" OPENCOMS_NO_UPDATE=1 pnpm --filter opencoms dev --local --host 127.0.0.1 --agent echo --no-browser >"$tmp/log" 2>&1 &
set +m
trap 'kill -- -$! 2>/dev/null || true; rm -rf "$tmp"' EXIT
for _ in $(seq 90); do
  OPENCOMS_LINK=$(grep -o 'opencoms://pair?[^[:space:]]*' "$tmp/log" | head -1) && break
  sleep 1
done
[ -n "${OPENCOMS_LINK:-}" ] || { cat "$tmp/log"; echo "opencoms gave no code"; exit 1; }
export OPENCOMS_LINK
"$@" || { sed 's/opencoms:\/\/pair?[^[:space:]]*/(the code)/' "$tmp/log" | tail -40; exit 1; }
