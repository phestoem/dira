# 16: Stage 0.5 contract — remove dual-read compatibility

**What to build:** Once cutover holds, remove dual-read adapters and retired parallel answer paths so the new shape is the only contract. Goldens stay green. No prod data rewrite beyond what 01b already applied.

**Blocked by:** 15

**Status:** draft — pending January review

- [ ] Dual-read compatibility removed
- [ ] No callers remain on retired parallel factual paths
- [ ] Family golden and prod golden pass
