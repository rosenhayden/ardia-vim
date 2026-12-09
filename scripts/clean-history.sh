#!/bin/sh
# Remove the `page#ardia-vim:<command>` rows the relay leaves in Ardia's history.
#   sh scripts/clean-history.sh [--days N] [--profile <profile id>]
# Each relayed key briefly puts a marker URL in the address bar, and Chromium's history records it like
# any same-page navigation. Without --profile it cleans every profile (ids: ardia call profiles.list).
set -eu
DAYS=365
PROFILE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --days) DAYS="$2"; shift 2 ;;
    --profile) PROFILE="$2"; shift 2 ;;
    *) echo "usage: $0 [--days N] [--profile ID]" >&2; exit 2 ;;
  esac
done

URLS="$(ardia history --json --days "$DAYS" --limit 0 | node -e '
let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
  const urls = [...new Set(JSON.parse(s).map((row) => row.url).filter((url) => /#ardia-vim:/.test(url)))].slice(0, 1000);
  process.stdout.write(JSON.stringify(urls));
});')"
if [ "$URLS" = "[]" ]; then echo "no ardia-vim rows in the last $DAYS days of history"; exit 0; fi

if [ -z "$PROFILE" ]; then
  PROFILE="$(ardia call profiles.list --json | node -e '
let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).map((p) => p.id).join(" ")));')"
fi
for id in $PROFILE; do
  node -e 'console.log(JSON.stringify({ urls: JSON.parse(process.argv[1]), profile: process.argv[2] }))' "$URLS" "$id" \
    | ardia call history.remove --params - >/dev/null
done
echo "removed $(node -e 'console.log(JSON.parse(process.argv[1]).length)' "$URLS") ardia-vim URLs from history ($PROFILE)"
