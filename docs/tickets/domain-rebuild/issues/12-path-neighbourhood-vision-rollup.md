# 12: path_between, neighbourhood, vision→projects rollup

**What to build:** Operations for neighbourhood and path_between over the confirmed graph. Vision answers roll up linked projects and may show project progress beside vision stage (stage set only by you). A shared name resolves to the vision with its projects unless the question clearly targets one project; if unclear, ask. Shared-name resolution is exercised through question→plan + operations. Exact TDD on fixtures; plan eval samples in English and Swahili where relevant.

**Blocked by:** 01a, 04

**Status:** draft — pending January review

- [ ] Neighbourhood and path_between return confirmed links only (plus optional unconfirmed mentions)
- [ ] Vision rollup aggregates linked projects; stage is never derived
- [ ] Ambiguous shared names ask; clear project questions hit the project
- [ ] Exact tests; Swahili covered in related plan eval samples
