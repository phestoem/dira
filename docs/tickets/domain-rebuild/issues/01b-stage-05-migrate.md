# 01b: Stage 0.5 migrate — prod data per ADR procedure

**What to build:** Existing prod data is migrated into the new shape with the settled truth mapping: user-confirmed and manually edited items become confirmed; auto-extracted items become proposed. Run only via the prod data-change procedure (ADR 0014): backup (database + uploads), dry-run list against prod read-only (`id`, old → new), your explicit yes in that turn, one transaction matched by id and current value (abort if drift), read-only verification, prod golden (family golden if people touched), log backup and commit in PROGRESS.md. Agents archive, never delete.

**Blocked by:** 01a

**Status:** draft — pending January review

- [ ] Dry-run list is produced from prod read-only and approved in-session before apply
- [ ] Apply is one transaction; mismatch with dry-run writes nothing
- [ ] Truth mapping matches ADR/CONTEXT (confirmed vs proposed)
- [ ] Prod golden (and family golden if people touched) pass after apply
