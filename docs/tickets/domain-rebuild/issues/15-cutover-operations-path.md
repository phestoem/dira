# 15: Cutover — factual asks via operations

**What to build:** Home/advisor factual questions route through question→plan and operations. Path telemetry measures ≥95% operations-only answers on the combined golden + synthetic harness. Phrase handlers remain safety/fallback only. Family golden and prod golden pass. No silent model answers claiming recorded facts.

**Blocked by:** 01b, 04, 05, 06, 08, 09, 10, 12, 13, 14

**Status:** draft — pending January review

- [ ] Factual asks use plan + operations templates + cite_sources
- [ ] ≥95% ops-path metric on harness (telemetry-defined)
- [ ] Family golden and prod golden pass
- [ ] Residual ≤5% is clarify/defer or non-factual — not invented “recorded” prose
- [ ] Legacy events kept only because current answers read them become source-only here (Phesto, 2026-12-05):
  `88730759…` (a cost list; vision spending reads its amount) and `b162c27e…` (a progress update; its progress is
  already a proposed `progress` fact on `0e1443d3…`). Archive each event and point it at its input row, as 01b did
  for the other source-only events. Full ids in the 01b plan (logs/, gitignored).
- [ ] People answers stop reading event text for kinship/gender (`peopleGrounding.kindOf` falls back to event
  records): seen in 01b on dev, where archiving a duplicate event dropped a child's "daughter" label.
