#!/usr/bin/env bash
# The Apple pipeline, run on a Mac by .github/workflows/apple.yml. It needs no account, key or secret.
set -euo pipefail
cd "$(dirname "$0")/.."
xcodebuild -version

if [ "${1:-}" = app ]; then
  # Started by ci/apple-e2e.sh, with a real computer program waiting: pair, say something, and see that the answer came.
  id=$2 app=$3 shot=$4
  xcrun simctl bootstatus "$id" -b >/dev/null
  xcrun simctl install "$id" "$app"
  bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
  SIMCTL_CHILD_OPENCOMS_LINK=$OPENCOMS_LINK SIMCTL_CHILD_OPENCOMS_SAY="Hello from $shot" xcrun simctl launch "$id" "$bundle"
  chats="$(xcrun simctl get_app_container "$id" "$bundle" data)/Library/Application Support/OpenComs/chats.json"
  ok=1
  for _ in $(seq 60); do
    # The echo agent repeats it, so it is there once as ours and once as the answer.
    python3 -c '
import json, sys
items = json.load(open(sys.argv[1]))["items"]
sys.exit(not any(not i["mine"] and sys.argv[2] in i["text"] for i in items))' "$chats" "Hello from $shot" 2>/dev/null && { ok=0; break; }
    sleep 1
  done
  sleep 2
  xcrun simctl io "$id" screenshot "/tmp/$shot.png" >/dev/null
  sips -Z 1100 "/tmp/$shot.png" >/dev/null
  echo "SHOT-BEGIN $shot.png"; base64 -b 2000 -i "/tmp/$shot.png"; echo "SHOT-END"
  xcrun simctl shutdown "$id"
  [ $ok = 0 ] || echo "::error title=No answer::The app on $shot paired or talked without an answer from the computer program"
  exit $ok
fi

echo "::group::Build the app, for simulators and for real devices"
project=(-project apps/apple/OpenComs.xcodeproj -scheme OpenComs -derivedDataPath /tmp/opencoms-app)
xcodebuild build -quiet "${project[@]}" -destination "generic/platform=iOS Simulator"
xcodebuild build -quiet "${project[@]}" -destination "generic/platform=iOS" -configuration Release CODE_SIGNING_ALLOWED=NO
echo "::endgroup::"

kit=apps/apple/OpenComsKit
echo "::group::Tests on the Mac, one of them with the real relay and computer program"
ci/apple-e2e.sh swift test --package-path "$kit"
echo "::endgroup::"

# The newest simulators this Mac has.
sims=$(xcrun simctl list devices available --json)
simulator() {
  python3 -c '
import json, re, sys
runtimes = [(tuple(map(int, re.findall(r"\d+", r))), d) for r, d in json.load(sys.stdin)["devices"].items() if f"SimRuntime.{sys.argv[1]}-" in r]
found = [x["udid"] for _, d in sorted(runtimes, key=lambda r: r[0]) for x in d if x["name"].startswith(sys.argv[2])]
print(found[-1] if found else "")' "$1" "$2" <<<"$sims"
}
need() {
  id=$(simulator "$1" "$2")
  [ -n "$id" ] || { echo "::error title=No simulator::This Mac has no $2 simulator"; exit 1; }
}

for target in "iOS|iPhone" "watchOS|Apple Watch"; do
  os=${target%|*} device=${target#*|}
  need "$os" "$device"
  echo "::group::Tests on $device"
  (cd "$kit" && xcodebuild test -quiet -scheme OpenComsKit -destination "platform=$os Simulator,id=$id" -derivedDataPath "/tmp/opencoms-$os")
  echo "::endgroup::"
done

for device in iPhone iPad; do
  need iOS "$device"
  echo "::group::The app on $device, with the real relay and computer program"
  ci/apple-e2e.sh bash ci/apple.sh app "$id" /tmp/opencoms-app/Build/Products/Debug-iphonesimulator/OpenComs.app "$device"
  echo "::endgroup::"
done
echo "::notice title=Apple tests passed::Mac, iPhone and Apple Watch, and the app on iPhone and iPad"
