# Mainline: you merge; agents stay on personal

Agents on any machine (Claude Code, Cursor, etc.) commit and push only to **`personal`**. Pull before work, push when done. **You** merge `personal` → `main` from your own terminal; hooks block every agent push to `main`, even with in-session approval.

An agent may run **deploy** only when you ask in **that** turn, and only after you have merged: backup first, then `/health` and prod readonly golden, then report. Approval never carries to a later turn. For prod secrets / `.env`, agents write the commands; **you** apply them.

## Status

Settled in grilling (agenda: who merges and deploys).
