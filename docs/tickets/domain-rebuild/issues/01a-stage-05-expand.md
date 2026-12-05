# 01a: Stage 0.5 expand — shape and adapters (dev)

**What to build:** The shared source / entity / fact / link shape exists beside the current store. Adapters can read both forms on `dira_dev`. Truth fields (proposed / confirmed / rejected / superseded) and lifecycle fields for events/projects are present. Family golden and prod golden still pass via the compatibility layer. No prod data rewrite in this ticket.

**Blocked by:** None (can start immediately).

**Status:** draft — pending January review

- [ ] New shape is readable through adapters without breaking existing Home/advisor paths
- [ ] Dual-read compatibility keeps family golden and prod golden green on dev
- [ ] Lexicons remain write-path safety only; no new phrase-route answers
