#!/bin/sh
# AG Ghost Prompt - Immediate Send-Time Settlement Hook (PreInvocation)
# Fires the instant the user sends a message, immediately settling whether the current turn's
# Ghost Prompt was accepted or ignored. Uses a <1ms file-status pre-check so tool-loop
# follow-up invocations never spawn extra Node processes once settled.

PAYLOAD="$(cat 2>/dev/null || true)"
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
NODE_RUNNER="$SCRIPT_DIR/bin/run-node.sh"
CLI_SCRIPT="$SCRIPT_DIR/core/cli.mjs"
DATA_ROOT="${PLUGIN_DATA:-$HOME/.gemini/config/plugin-data/ag-ghost-prompt}"

if [ -x "$NODE_RUNNER" ] && [ -f "$CLI_SCRIPT" ] && [ -n "$PAYLOAD" ]; then
  CONV_ID="$(printf '%s' "$PAYLOAD" | sed -n 's/.*"conversationId"[[:space:]]*:[[:space:]]*"\([0-9a-fA-F-]*\)".*/\1/p' | head -n 1 | tr 'A-F' 'a-f')"
  if [ -n "$CONV_ID" ]; then
    PRED_FILE="$DATA_ROOT/predictions/$CONV_ID.json"
    if [ -f "$PRED_FILE" ] && grep -Eq '"status"[[:space:]]*:[[:space:]]*"(ready|materialized)"' "$PRED_FILE" 2>/dev/null; then
      nohup "$NODE_RUNNER" "$CLI_SCRIPT" hook-pre-invocation --payload "$PAYLOAD" </dev/null >/dev/null 2>&1 &
    fi
  fi
fi

printf '{}\n'
