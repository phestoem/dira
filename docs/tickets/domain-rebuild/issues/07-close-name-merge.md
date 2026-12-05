# 07: Close-name merge propose and confirm

**What to build:** A name close to an existing entity becomes a proposed merge (“this is X?”), never a silent new entity. Confirm merges into the survivor (`merged` points at survivor). Reject leaves entities separate. Exact tests at the confirmation boundary.

**Blocked by:** 02

**Status:** draft — pending January review

- [ ] Close names propose merge; do not create a duplicate entity
- [ ] Confirm sets merged → survivor and updates neighbourhood reads
- [ ] Reject leaves both entities active
- [ ] Exact TDD at the confirmation boundary
