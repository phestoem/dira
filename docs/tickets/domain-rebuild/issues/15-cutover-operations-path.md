# 15: Cutover — factual asks via operations

**What to build:** Home/advisor factual questions route through question→plan and operations. Path telemetry measures ≥95% operations-only answers on the combined golden + synthetic harness. Phrase handlers remain safety/fallback only. Family golden and prod golden pass. No silent model answers claiming recorded facts.

**Blocked by:** 01b, 04, 05, 06, 08, 09, 10, 12, 13, 14

**Status:** draft — pending January review

- [ ] Factual asks use plan + operations templates + cite_sources
- [ ] ≥95% ops-path metric on harness (telemetry-defined)
- [ ] Family golden and prod golden pass
- [ ] Residual ≤5% is clarify/defer or non-factual — not invented “recorded” prose
