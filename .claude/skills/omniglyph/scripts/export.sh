#!/usr/bin/env bash
# Run OmniGlyph's offline export (text -> PNG pages) from a pinned version.
# The `omniglyph` command in 1.4.0 does nothing: its launcher imports
# dist/node.js, which only starts when it is the script node was given.
# So this calls dist/node.js directly.
set -euo pipefail

VERSION="1.4.0"
CACHE="${OMNIGLYPH_HOME:-${XDG_CACHE_HOME:-$HOME/.cache}/omniglyph-$VERSION}"
ENTRY="$CACHE/node_modules/omniglyph/dist/node.js"

if [ ! -f "$ENTRY" ]; then
  echo "[omniglyph] installing omniglyph@$VERSION into $CACHE" >&2
  mkdir -p "$CACHE"
  npm install --prefix "$CACHE" "omniglyph@$VERSION" \
    --ignore-scripts --no-audit --no-fund --silent >&2
fi

exec node "$ENTRY" export "$@"
