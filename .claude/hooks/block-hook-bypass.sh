#!/usr/bin/env bash
# PreToolUse guardrail: the git pre-commit hook (contamination scan) must not be skipped.
# Blocks git commands that pass --no-verify, commit -n, or change core.hooksPath to anything but .githooks.
INPUT="$(cat)"
CMD="$(printf '%s' "$INPUT" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)" || {
  echo "BLOCKED by guardrail (hook bypass): could not read the command" >&2; exit 2; }
if printf '%s' "$CMD" | grep -qE -- '--no-verify'; then
  echo "BLOCKED by guardrail (hook bypass): --no-verify skips the contamination scan" >&2; exit 2
fi
if printf '%s' "$CMD" | grep -qE 'git([[:space:]]+-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?)*[[:space:]]+commit([[:space:]]+[^;&|]*)?[[:space:]]-[a-zA-Z]*n'; then
  echo "BLOCKED by guardrail (hook bypass): commit -n skips the contamination scan" >&2; exit 2
fi
if printf '%s' "$CMD" | grep -qE 'core\.hooksPath' && ! printf '%s' "$CMD" | grep -qE 'core\.hooksPath[= ]+\.githooks([[:space:];&|]|$)'; then
  echo "BLOCKED by guardrail (hook bypass): core.hooksPath must stay .githooks" >&2; exit 2
fi
exit 0
