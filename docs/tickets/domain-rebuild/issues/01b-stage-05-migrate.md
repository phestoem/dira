# 01b: Stage 0.5 migrate — prod data per ADR procedure

**What to build:** Existing prod data is migrated into the new shape with the settled truth mapping: user-confirmed and manually edited items become confirmed; auto-extracted items become proposed. Run only via the prod data-change procedure (ADR 0014): backup (database + uploads), dry-run list against prod read-only (`id`, old → new), your explicit yes in that turn, one transaction matched by id and current value (abort if drift), read-only verification, prod golden (family golden if people touched), log backup and commit in PROGRESS.md. Agents archive, never delete.

**Blocked by:** 01a

**Status:** done: applied on dev and prod (2026-12-05).

## Prod dry run (2026-12-05, read-only)
- psql in the postgres container, session `default_transaction_read_only=on`; prod `.env` not read; no migrate, no
  deploy. Plan: logs/01b-plan-prod-20261205.json (gitignored); scripts private/01b/prod-dump.sql, plan-prod.mjs.
- 60 of 64 prod events match the dev copy exactly in the compared fields; same rules as dev round 4 give the same
  counts as dev. Flagged: 4 events created on prod on 2026-12-04 and 1 project entity from the 22 Nov one-off.
- Decided (Phesto, 2026-12-05): `1992f6c3` done; `6fd27d43` archived (duplicate); `6e79aac3`, `5ed32aba` stay
  archived; truth confirmed for all four (typed); entity `5c53825b` unchanged; no electrical progress fact. Plan r2:
  0 flagged, 0 problems (logs/01b-plan-prod-20261205-r2.json).
- Deployed 2026-12-05 (backup first; migration 20261205180000 applied; prod golden readonly 29/29). Final dry run,
  read-only after the deploy, also checks the 01a columns the apply matches on: 0 flagged, 0 problems
  (logs/01b-plan-prod-20261205-final.json).
- Applied on prod 2026-12-05 (Phesto's yes): plan sha256 checked; backup
  /opt/qusaz/backups/dira/pre-01b-apply/dira_20261205_200400.dump; rehearsed on a restore of it; one serializable
  transaction via psql in the container, every update matched by id + current value; read-only verify OK; prod golden
  readonly 29/29, fixture 29/29 + gates.
- Before apply: prod must have migration 20261205180000 (deploy), and the dry run is re-run read-only so the apply
  list matches prod at that moment (ADR 0014).

## Dev result (2026-12-05)
- Plan from a READ ONLY dump, reviewed by Phesto in three rounds; scripts in `private/01b/` (gitignored, personal
  data). Backup `/opt/qusaz/backups/dira_dev/dira_dev_pre_01b_apply_20261205_164704.dump`.
- One Serializable transaction, matched by id and current value: 112 field changes on 60 events; created 1 source,
  2 entities (marked proposed in attributes), 2 links (`suggested`), 8 facts (all `proposed`). Nothing deleted.
- Read-only verify: 0 values differ from the plan. Events: truth confirmed 60; lifecycle done 24, planned 5,
  in_progress 2, unset 2 (one open conflict, one progress update kept until cutover); archived 27 (lifecycle unset).
  Links: confirmed 17, rejected 2, proposed 2. Facts: proposed 8.
- Golden fixture 27/27 + gates; live readonly 27/27, no rows changed. Two live answers changed (see PROGRESS).
- Round 4 (same day, Phesto): the 9 people/name notes restored as events (lifecycle unset; source-only at cutover,
  ticket 15), person kinds set as his manual edits (3 sons, 1 daughter; one `manual_edit` source). Backup
  `/opt/qusaz/backups/dira_dev/dira_dev_pre_01b_round4_20261205_170752.dump`; one transaction, 13 changes, matched
  by id + current value. Events now: lifecycle unset 11, done 24, planned 5, in_progress 2; archived 18.
- "I have four sisters" now routes as a statement by code (it flipped between statement and model answer, 32 of 54
  past live runs answered; the answer miscounted although its prompt listed all four sisters: no event caused it).
  Golden: fixture 29/29 + gates, live readonly 29/29, no rows changed (3 new cases).

- [ ] Dry-run list is produced from prod read-only and approved in-session before apply
- [ ] Apply is one transaction; mismatch with dry-run writes nothing
- [ ] Truth mapping matches ADR/CONTEXT (confirmed vs proposed)
- [ ] Prod golden (and family golden if people touched) pass after apply
