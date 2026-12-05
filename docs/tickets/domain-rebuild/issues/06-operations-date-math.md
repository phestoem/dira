# 06: Operations — date math and planned-past-due

**What to build:** Date operations honour precision (day/month/year), ranges, approximate flag, and relative resolution from source received-at in home timezone (zone stored on resolve). A planned event past its date is flagged for you (“did this happen?”), never auto-marked done. Fixture-based exact TDD.

**Blocked by:** 01a

**Status:** draft — pending January review

- [ ] Never invents day or month when precision is coarser
- [ ] Relative dates resolve from received-at + home timezone; phrase kept as evidence
- [ ] Planned past due surfaces a flag, not lifecycle=done
- [ ] Exact tests use fixtures only
