#!/bin/sh
# Resolve Node.js reliably across macOS GUI launches (Homebrew, /usr/local, NVM, PATH, or Electron fallback)
if [ -n "$AG_NODE_BIN" ] && [ -x "$AG_NODE_BIN" ]; then
  exec "$AG_NODE_BIN" "$@"
fi

for candidate in \
  "/opt/homebrew/bin/node" \
  "/usr/local/bin/node"
do
  if [ -x "$candidate" ]; then
    exec "$candidate" "$@"
  fi
done

if [ -d "$HOME/.nvm/versions/node" ]; then
  NVM_NODE="$(ls -1d "$HOME"/.nvm/versions/node/v*/bin/node 2>/dev/null | sort -V | tail -n 1)"
  if [ -n "$NVM_NODE" ] && [ -x "$NVM_NODE" ]; then
    exec "$NVM_NODE" "$@"
  fi
fi

if command -v node >/dev/null 2>&1; then
  exec node "$@"
fi

for app_elec in \
  "/Applications/Antigravity.app/Contents/MacOS/Electron" \
  "$HOME/Applications/Antigravity.app/Contents/MacOS/Electron"
do
  if [ -x "$app_elec" ]; then
    ELECTRON_RUN_AS_NODE=1 exec "$app_elec" "$@"
  fi
done

echo '{"error":"node runtime not found"}' >&2
exit 127
