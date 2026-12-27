#!/usr/bin/env bash
# Rehearsal of docs/APPLE_TESTING.md from a fresh copy, on this branch only. Not for the base branch.
set -uo pipefail
hide() { sed -E 's/opencoms:\/\/[^[:space:]]*/(the code)/g' | grep -vE '[█▀▄]' ; }
sw_vers; xcodebuild -version; node --version
cd "$(mktemp -d)"
echo "::group::Get the code"
git clone -q -b claude/project-thread-wgjjcl https://github.com/tylerwarburton/sprite-core.git && cd sprite-core || exit 1
git log --oneline -1
echo "::endgroup::"
echo "::group::run.sh without an account or device (should say what to do)"
apps/apple/run.sh; echo "exit $?"
echo "::endgroup::"
echo "::group::run.sh simulator"
time apps/apple/run.sh simulator || exit 1
git status --short
echo "::endgroup::"
export OPENCOMS_HOME=$(mktemp -d) OPENCOMS_NO_UPDATE=1
echo "::group::npx opencoms from npm, no AI on this Mac"
( cd /tmp; tail -f /dev/null | npx -y opencoms --no-browser >/tmp/plain.log 2>&1 & echo $! >/tmp/plain.pid ); sleep 40
hide </tmp/plain.log | head -60
pkill -f 'opencoms --no-browser'; sleep 2
echo "::endgroup::"
echo "::group::npx opencoms link claude, without Claude Code"
( cd /tmp; perl -e 'alarm 60; exec @ARGV' npx -y opencoms link claude </dev/null 2>&1 | hide | head -30 )
echo "::endgroup::"
echo "::group::The app talks to it through the public relay"
export OPENCOMS_HOME=$(mktemp -d)
( cd /tmp; tail -f /dev/null | npx -y opencoms --agent echo --no-browser >/tmp/echo.log 2>&1 & )
for _ in $(seq 60); do link=$(grep -o 'opencoms://pair?[^[:space:]]*' /tmp/echo.log | head -1) && break; sleep 1; done
[ -n "${link:-}" ] || { hide </tmp/echo.log; exit 1; }
app=apps/apple/build/Build/Products/Debug-iphonesimulator/OpenComs.app
bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
SIMCTL_CHILD_OPENCOMS_LINK=$link SIMCTL_CHILD_OPENCOMS_SAY="Hello through the relay" xcrun simctl launch --terminate-running-process booted "$bundle"
chats="$(xcrun simctl get_app_container booted "$bundle" data)/Library/Application Support/OpenComs/chats.json"
ok=1
for _ in $(seq 60); do
  python3 -c 'import json,sys; sys.exit(not any(not i["mine"] and "through the relay" in i["text"] for i in json.load(open(sys.argv[1]))["items"]))' "$chats" 2>/dev/null && { ok=0; break; }
  sleep 1
done
sleep 2; xcrun simctl io booted screenshot /tmp/r.png >/dev/null; sips -Z 1100 /tmp/r.png >/dev/null
echo "SHOT-BEGIN rehearsal.png"; base64 -b 2000 -i /tmp/r.png; echo "SHOT-END"
hide </tmp/echo.log | tail -15
echo "answer came: $([ $ok = 0 ] && echo yes || echo no)"
echo "::endgroup::"
exit $ok
