# 15: Cutover — factual asks via operations

**What to build:** Home/advisor factual questions route through question→plan and operations. Path telemetry measures ≥95% operations-only answers on the combined golden + synthetic harness. Phrase handlers remain safety/fallback only. Family golden and prod golden pass. No silent model answers claiming recorded facts.

**Blocked by:** 01b, 04, 05, 06, 08, 09, 10, 12, 13, 14

**Status:** draft — pending January review

- [ ] Factual asks use plan + operations templates + cite_sources
- [ ] ≥95% ops-path metric on harness (telemetry-defined)
- [ ] Family golden and prod golden pass
- [ ] Residual ≤5% is clarify/defer or non-factual — not invented “recorded” prose
- [ ] Legacy events kept only because current answers read them become source-only here (Phesto, 2026-12-05).
  Archive each one (lifecycle unset) and point its `sourceIds` at its input row; full ids in the 01b plans
  (logs/01b-plan-dev-20261205-r3.json and -r4.json, gitignored):
  - `88730759…` a cost list (vision spending reads its amount);
  - `b162c27e…` a progress update (its progress is already a proposed `progress` fact on `0e1443d3…`);
  - 9 people/name notes, archived in 01b and restored the same day because people answers still read event text:
    `ae19f5e8…`, `078aad47…`, `89d8fe8d…`, `d199a7d4…`, `0b6c6284…`, `dc60f63a…`, `3e6e11ae…`, `e9a629c2…`,
    `4333ec32…`. Their `sourceIds` already cite their input rows; their missing facts exist as proposed facts/links.
- [ ] Remove the stop-gap `familyStatement.isCountStatement` and its router override (intentRouter: a count of
  relatives with no names is forced to a statement) once statements go through the question→plan path; keep its
  golden case (four-sisters-statement). Added 2026-12-05 in 01b.
- [ ] People answers stop reading event text for kinship/gender (`peopleGrounding.kindOf` falls back to event
  records): seen in 01b on dev, where archiving a duplicate event dropped a child's "daughter" label.
- [ ] Every intake becomes a `Source` (ADR 0006), whatever path handles it. This undoes ticket 02's stop-gap, where
  a `Source` is written only when the new path takes a statement (card, "already recorded" note, or question back)
  and messages handed to the old path are stored only as before (Phesto, 2026-12-06).
