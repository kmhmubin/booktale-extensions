#!/bin/sh
# Serve this checkout to a phone running a debug Booktale build, for testing plugins before they're signed.
# In the app: Extensions › Repositories › Add Developer Repository. Needs booktale-cli, adb and python3.
# Re-run after editing a plugin, then Refresh in the app; the edited plugin shows as an update.
set -e
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cp ./*.js "$out"/
cp -r icons "$out"/
# A throwaway key: the app doesn't check a developer repository's signature.
booktale-cli plugins-index "$out" "$out/dev.key" >/dev/null
rm "$out/dev.key" "$out/index.json.sig"
sed -i 's/"name": "Booktale"/"name": "Booktale (dev)"/' "$out/index.json"
adb reverse tcp:8000 tcp:8000
echo "Serving $(ls ./*.js | wc -l) plugins at http://127.0.0.1:8000/index.json (Ctrl-C to stop)"
cd "$out"
python3 -m http.server 8000 --bind 127.0.0.1
