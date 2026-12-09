#!/bin/sh
# Install ardia-vim into Ardia: the userscript (in-page keys) and the plugin (browser-level keys).
#   sh scripts/install.sh               both
#   sh scripts/install.sh --userscript  only the userscript (set relay: false in src/userscript/config.ts
#                                       and rebuild first, so browser-level keys fall back gracefully)
# Uses the committed builds; no npm install needed. Needs Ardia running with its command line allowed.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ONLY_SCRIPT=0
[ "${1:-}" = "--userscript" ] && ONLY_SCRIPT=1

command -v ardia >/dev/null || { echo "ardia isn't on PATH: install Ardia's command line first" >&2; exit 1; }

echo "== userscript"
ardia scripts install "$ROOT/dist/ardia-vim.user.js"

if [ "$ONLY_SCRIPT" = 0 ]; then
  echo "== plugin"
  ardia plugins check "$ROOT/plugin/ardia-vim"
  ardia plugins install --force "$ROOT/plugin/ardia-vim"
  echo "== turning the plugin on"
  # Plugins start off. This only asks Ardia to show its consent sheet; you approve it there.
  ardia plugins enable ardia-vim || echo "Open Ardia's Settings > Plugins and turn on Vim Keys."
  echo
  echo "Approve the Vim Keys sheet in Ardia. It asks for: see your tabs (to check a key came from the"
  echo "tab you're on), see whole addresses (the relay travels in the URL fragment) and run Ardia commands."
fi
echo
echo "Done. Reload open pages, then press ? on any page for the keys."
