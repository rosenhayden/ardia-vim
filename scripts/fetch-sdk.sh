#!/bin/sh
# Fetch Ardia's private plugin SDK (not published to npm) into vendor/plugin-sdk,
# pinned to the Ardia release the plugin targets. Only needed to rebuild the plugin;
# plugin/ardia-vim/dist/index.js is committed.
set -eu
TAG="${ARDIA_SDK_TAG:-v0.2.50}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/vendor/plugin-sdk"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$TAG" --filter=blob:none --sparse \
  https://github.com/ardia-browser/ardia.git "$TMP/ardia"
git -C "$TMP/ardia" sparse-checkout set packages/plugin-sdk
rm -rf "$DEST"
mkdir -p "$ROOT/vendor"
cp -R "$TMP/ardia/packages/plugin-sdk" "$DEST"
echo "$TAG" > "$DEST/TAG"
echo "plugin SDK $TAG -> vendor/plugin-sdk (GPL-3.0, from github.com/ardia-browser/ardia)"
