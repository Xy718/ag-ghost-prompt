#!/bin/sh
# AG Ghost Prompt - Non-blocking Stop Hook
# Fires when an agent turn completes (NO_TOOL_CALL & fullyIdle), immediately spawns
# detached background prediction (<5ms), and returns allow without blocking the UI.

PAYLOAD="$(cat 2>/dev/null || true)"
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
NODE_RUNNER="$SCRIPT_DIR/bin/run-node.sh"
CLI_SCRIPT="$SCRIPT_DIR/core/cli.mjs"

if [ -x "$NODE_RUNNER" ] && [ -f "$CLI_SCRIPT" ] && [ -n "$PAYLOAD" ]; then
  # Parse conversationId, transcriptPath, terminationReason, and fullyIdle safely via node in background
  nohup "$NODE_RUNNER" -e '
    const { spawn } = require("node:child_process");
    try {
      const data = JSON.parse(process.argv[1] || "{}");
      const reason = String(data.terminationReason || "");
      const idle = data.fullyIdle !== false;
      const convId = String(data.conversationId || "");
      const tPath = String(data.transcriptPath || "");
      if (convId && (!reason || reason === "NO_TOOL_CALL")) {
        const subCmd = idle
          ? [process.argv[2], "trigger", "--conversation", convId, "--transcript", tPath, "--from-stop-hook"]
          : [process.argv[2], "mark-busy", "--conversation", convId, "--transcript", tPath];
        const child = spawn(process.execPath, subCmd, {
          detached: true,
          stdio: "ignore",
          env: process.env,
        });
        child.unref();
      }
    } catch {}
  ' "$PAYLOAD" "$CLI_SCRIPT" </dev/null >/dev/null 2>&1 &
fi

printf '{"decision":"allow"}\n'
