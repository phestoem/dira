# 01a: Stage 0.5 expand — shape and adapters (dev)

**What to build:** The shared source / entity / fact / link shape exists beside the current store. Adapters can read both forms on `dira_dev`. Truth fields (proposed / confirmed / rejected / superseded) and lifecycle fields for events/projects are present. Family golden and prod golden still pass via the compatibility layer. No prod data rewrite in this ticket.

**Blocked by:** None (can start immediately).

**Status:** done on dev (2026-12-05). Prod not migrated: that is 01b.

- [x] New shape is readable through adapters (`api/src/services/domain/shape.js`) without wiring Home/advisor yet
- [x] Dual-read compatibility keeps family golden green on **dira_dev**: fixture 27/27 + gates, live readonly 27/27 with no rows changed. Prod golden not run: prod is not migrated and this ticket does not touch it (01b).
- [x] Lexicons remain write-path safety only; no new phrase-route answers
- [x] Schema expand + migration file `20261205180000_domain_shape_expand` (Source, Fact, Event truth/lifecycle columns)
- [x] Unit tests `api/test/domain-shape.test.js`

## Result on dira_dev (2026-12-05)

- Database checked by name only: `dira_dev`. Dump first:
  `/opt/qusaz/backups/dira_dev/dira_dev_pre_domain_expand_20261205_154649.dump`.
- Migration `20261205180000_domain_shape_expand` reviewed as additive (2 new tables; 6 new columns, all nullable
  or defaulted; indexes and foreign keys on the new tables only; nothing dropped, renamed or tightened), then
  `prisma migrate deploy` (only pending migration), `prisma generate`, dev API restarted (process group, 4801).
- Schema vs database: one difference, `relationships.updatedAt` has a DB default the schema does not declare. It
  is in the pre-migration dump too, so not from this ticket; left alone.
- `npm test` 124/124; golden fixture 27/27 + gates; golden live readonly 27/27, no rows changed.
- Adapters vs old tables (counts only; diary text not read):

| Shape | Old tables | Through adapters | Check |
|---|---|---|---|
| sources | sources 0 + input_queue 79 + diary_entries 2 = 81 | 81 (79 from input_queue, normal; 2 from diary, sealed) | every row classified from its own table |
| entities | 16 (active 16, merged 0, self 1) | 16 (active 16, self 1) | statuses equal |
| events | 60 (active 41, archived 17, planned 2; 37 dated: 35 day, 2 month) | 60: truth confirmed 60; lifecycle in_progress 41, done 17, planned 2; precision day 35, month 2, none 23 | no date lost or invented; precision kept |
| facts | 0 | 0 | new table, empty until 01b |
| links | 19 (confirmed 17, rejected 2) | 19 (confirmed 17, rejected 2) | statuses and endpoints equal |

- For 01b to settle (the adapters read them this way today, not wrong for 01a): every legacy event reads as
  `confirmed` (the spec wants auto-extracted ones `proposed`); `archived` events read as lifecycle `done`; and
  `active` events, past one-off events included, read as `in_progress`.
- Logs: `logs/npmtest-domain-expand-20261205-1547.log`, `logs/golden-domain-expand-fixture-20261205-1547.log`,
  `logs/golden-domain-expand-live-20261205-1551.log`, `logs/domain-expand-adapter-counts-20261205-1557.json`.
