# 01a: Stage 0.5 expand — shape and adapters (dev)

**What to build:** The shared source / entity / fact / link shape exists beside the current store. Adapters can read both forms on `dira_dev`. Truth fields (proposed / confirmed / rejected / superseded) and lifecycle fields for events/projects are present. Family golden and prod golden still pass via the compatibility layer. No prod data rewrite in this ticket.

**Blocked by:** None (can start immediately).

**Status:** in progress (implementing on personal)

- [x] New shape is readable through adapters (`api/src/services/domain/shape.js`) without wiring Home/advisor yet
- [ ] Dual-read compatibility keeps family golden and prod golden green on **dira_dev** (blocked here: local `.env` points at `dira`, Postgres down; migration not applied to prod `dira`)
- [x] Lexicons remain write-path safety only; no new phrase-route answers
- [x] Schema expand + migration file `20261205180000_domain_shape_expand` (Source, Fact, Event truth/lifecycle columns)
- [x] Unit tests `api/test/domain-shape.test.js`
