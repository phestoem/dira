# 14: Diary sealing and Altimetrix bridge rules (with tests)

**What to build:** Enforce diary ≠ journal: sealed diary sources never go to models, embeddings, summaries, search, digest, nudges, bridge, or logs; encrypted backups only. Journal is a normal source; Altimetrix share is per-entry default off. Bridge outbound: events/documents; people as confirmed entities else “someone”; journal only when shared; diary never. Inbound: read-only when answering, never on save; proposals through confirmation. Async with retries; failure never blocks save/answer. Flags DIRA_BRIDGE and DIRA_BRIDGE_JOURNAL. Tests prove the exclusions and non-blocking behaviour (no real secrets in fixtures).

**Blocked by:** 01a, 08

**Status:** draft — pending January review

- [ ] Sealed diary never enters understand, search, digest, nudges, bridge, or logs
- [ ] Journal share default off; outbound people rule uses confirmed only
- [ ] Inbound Altimetrix never writes facts/events/links directly
- [ ] Bridge failure does not block save or answer (tested)
