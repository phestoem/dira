# 02: First tracer — typed statement to cited answer

**What to build:** End-to-end loop: typed statement → understand proposals (with evidence) → one confirmation card per source → confirm → ask a factual question answered by operations with cite_sources and code-template wording. Includes an understand eval cell for that statement class (English and Swahili) and one exact end-to-end test. Proves Stage 0.5 contract plus both seams on the narrowest vertical slice.

**Blocked by:** 01a

**Status:** done (2026-12-06) on branch `domain/02-tracer`; dev only, unmerged and flag-off (`DIRA_UNDERSTAND_V2`)
until January. Understand model gpt-4o-mini. Final eval (sentence-number evidence, 3 runs): recall 93.3%, precision
100%, wrong-person 0, questions 2/2.

## Plan (agreed with Phesto, 2026-12-05)
- Statement class: a person's birth date, birthplace, residence (`born_on`, `born_in`, `lives_in`), English and Swahili.
- Flag `DIRA_UNDERSTAND_V2`, default off; with it off none of the new code runs. Old paths untouched.
- Every statement the new path takes (a card, an "already recorded" note, or a question back) is stored as a
  `Source`; a message it hands back to the old path is stored by the old path as before (no double intake). Understand (one model call, compact confirmed context)
  returns proposals; code guards drop anything without exact evidence, with an invented day, or with a subject it
  cannot resolve to exactly one person (ask instead: zero wrong-person).
- Proposals are written at intake as `proposed` facts citing the source (decision 4). A new person stays a mention
  on the fact until confirmed; no entity exists before that.
- One card per source. Ticked -> confirmed; unticked -> rejected (decision 3); dismiss -> all rejected, source kept.
  Identical confirmed value -> not proposed ("already recorded"); different confirmed value -> stays proposed as a
  conflict, nothing superseded (ticket 13).
- Questions in the class: a minimal `lookup` plan from the same understand call (decision 5; full plan eval in 04).
  Operations read confirmed facts **and confirmed entity attributes (birth date, death date, kind, links) via the
  01a adapters, citing the entity as source** (decision 2, changed by Phesto). Fall through to the old path only
  when neither answers. Wording from code templates; no model on the answer path.
- Tests: confirmation and answer exact TDD (incl. an entity-attribute answer); one end-to-end exact test; guards;
  eval cell (recall >= 85%, zero wrong-person, precision reported; mean of 3 runs; incl. a Swahili statement).
- Out of scope: review queue (03), full question plan (04), count/sum (05), relative dates (06), close-name merge
  (07), documents/email (08), synthetic suite (09), shadow (10), discovery (11), supersede actions (13), cutover
  (15), events, money, Swahili answer wording, prod.

- [ ] Typed statement yields proposals only (never silent confirmed truth)
- [ ] One card per source; confirm writes confirmed fact with source citation
- [ ] Follow-up question answers via operations templates + cite_sources (no model on answer path)
- [ ] Understand eval cell covers English and Swahili for this class; zero wrong-person
- [ ] Family golden still green
