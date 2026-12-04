#!/usr/bin/env bash
set -euo pipefail

INPUT="$(cat)"
CMD="$(python3 - <<'PY' "$INPUT"
import json, sys
raw = sys.argv[1]
try:
    data = json.loads(raw)
except Exception:
    print("")
    raise SystemExit(0)
tool_input = data.get("tool_input") or {}
print(tool_input.get("command", ""))
PY
)"

is_push_to_main() {
  local cmd="$1"

  # Explicit destination refspec to main, e.g. personal:main or HEAD:main.
  if [[ "$cmd" =~ :main([[:space:]]|$) ]]; then
    return 0
  fi

  # Explicit branch argument "main", e.g. git push origin main.
  if [[ "$cmd" =~ (^|[[:space:]])main([[:space:]]|$) ]]; then
    return 0
  fi

  # Plain push from main (e.g. git push, git push origin) targets upstream main.
  if [[ "$cmd" =~ ^git[[:space:]]+push([[:space:]]+--[^[:space:]]+)*([[:space:]]+[[:alnum:]_.:/-]+)?[[:space:]]*$ ]]; then
    local current_branch
    current_branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || true)"
    if [[ "$current_branch" == "main" ]]; then
      return 0
    fi
  fi

  return 1
}

if [[ "$CMD" =~ ^git[[:space:]]+push([[:space:]]|$) ]] && is_push_to_main "$CMD"; then
  echo "BLOCKED: pushes to main are blocked by guardrail." >&2
  exit 2
fi

exit 0
