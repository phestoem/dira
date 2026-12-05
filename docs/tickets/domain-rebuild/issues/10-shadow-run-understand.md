# 10: Shadow-run understand (capped / dira_dev)

**What to build:** Understand runs in shadow on dira_dev or a capped sample: dual-compare logs versus current paths; no user-visible cutover; no dual-write of confirmed truth. Failures do not block saves or answers.

**Blocked by:** 02, 08

**Status:** draft — pending January review

- [ ] Shadow runs are capped / non-prod-user-visible
- [ ] Logs compare proposals without writing confirmed state
- [ ] Save and answer paths remain unblocked on shadow failure
