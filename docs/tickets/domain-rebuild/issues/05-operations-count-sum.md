# 05: Operations — count and sum (money rules)

**What to build:** Count and sum over the confirmed graph only, with money rules: amount + currency + direction; original amount text as evidence; “paid toward” counts a purchase once; sums stay single-currency unless a confirmed FX fact exists; proposed items never enter aggregates. Fixture-based exact TDD (no model).

**Blocked by:** 01a

**Status:** draft — pending January review

- [ ] Proposed facts never affect count/sum
- [ ] Paid-toward does not double-count the purchase
- [ ] Multi-currency without FX reports per currency or “conversion not recorded”
- [ ] Exact tests use fixtures only
