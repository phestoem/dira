#!/usr/bin/env bash
# PreToolUse guardrail: blocks any git push that could reach main (fails closed).
# The parsing is in block_dangerous_git.py. Any exit other than 0 from it,
# including a crash or a missing python3, blocks the command (exit 2).
INPUT="$(cat)"
OUT="$(printf '%s' "$INPUT" | python3 "$(dirname "$0")/block_dangerous_git.py" 2>&1)"
CODE=$?
if [ "$CODE" -eq 0 ]; then
  exit 0
fi
echo "${OUT:-BLOCKED by guardrail: checker exited $CODE}" >&2
exit 2
