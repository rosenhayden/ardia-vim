#!/bin/sh
# Remove ardia-vim from Ardia: the userscript and the plugin. Leaves this folder alone.
set -eu
command -v ardia >/dev/null || { echo "ardia isn't on PATH" >&2; exit 1; }
ardia scripts uninstall ardia-vim || echo "(the userscript wasn't installed)"
ardia plugins remove ardia-vim || echo "(the plugin wasn't installed)"
echo "Removed. Pages that are already open keep the keys until they reload."
echo "To clear relay markers from history: sh scripts/clean-history.sh"
