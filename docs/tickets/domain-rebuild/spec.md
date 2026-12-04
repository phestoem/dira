# Domain rebuild: understand → confirm → answer

Status: draft — pending my review

## Problem Statement

DIRA’s personal scope works, but understanding and answering are tangled in dozens of phrase gates, relation-specific handlers, and parallel read paths. The same question can get different answers depending on whether Home, the advisor, the digest, or a vision/timeline path runs. Lexicons decide meaning; the model invents when code does not catch a phrasing; “recorded” is not always backed by a confirmed fact or event with a cited source. Rebuild work must follow the settled domain model (sources, entities, events, facts, links; confirmation tiers; vision owns projects) without breaking prod: family golden and prod golden must pass at every stage.

## Solution

Introduce a shared data shape (Stage 0.5), then two seams split at the proposal boundary:

1. **Understand** — immutable **source** in → **proposals** out (entities, events, facts, links, each with evidence and truth status `proposed`). Model-assisted. Evaluated by a scored eval suite (recall, precision, zero wrong-person), not brittle exact string asserts.
2. **Answer / operations** — **confirmed** graph state in → answer out (`lookup`, `count`, `sum`, `date`, `path`, `cite`, recorded / not recorded). Pure code. Exact TDD tests; no model calls.

**Confirmation** sits on the boundary: proposals → confirmed (or rejected / superseded) state; one card per source; merge and promote; deterministic tests at that boundary. Goldens (family + synthetic cross-domain) are the harness, not a third seam. Lexicons remain only as write-path safety checks. Discovery (background proposals with evidence) and Altimetrix/diary rules from the ADRs apply.

## Seams (agreed)

| Seam | Input | Output | Kind of test |
|---|---|---|---|
| Understand | Source (+ prior confirmed context for resolution) | Proposals with evidence | Eval suite: recall, precision, zero wrong-person |
| Confirmation (boundary) | Proposals + user actions | Confirmed / rejected / superseded / merged graph | Exact TDD |
| Answer / operations | Confirmed graph | Answers + citations | Exact TDD, no model |

Shared contract: Stage 0.5 entity / relation / fact(+event) model with evidence and status.

## User Stories

1. As the owner, I want every intake stored as an immutable source with received-at, so that nothing is lost even when understanding yields nothing.
2. As the owner, I want facts and events to cite their source(s), so that every answer can be traced.
3. As the owner, I want one source to yield many events and facts, so that a long message or document is not forced into a single row.
4. As the owner, I want one event to cite many sources, so that two receipts for the same purchase do not become two purchases.
5. As the owner, I want events to carry happened-at with day/month/year precision, so that the system never invents a day.
6. As the owner, I want approximate and range dates, so that “around 2010” and “March–May 2024” stay honest.
7. As the owner, I want relative dates resolved from the source’s received-at in my home timezone, so that “yesterday” is stable and the original phrase stays as evidence.
8. As the owner, I want truth status on facts, links, and events, so that document-extracted events need confirming like facts.
9. As the owner, I want lifecycle status on events and projects (planned / in_progress / done / cancelled), so that progress is not confused with confirmation.
10. As the owner, I want progress percentages as facts on in_progress work, so that “~70%” is queryable and not a fake status.
11. As the owner, I want planned items past their date flagged for me, so that nothing is auto-marked done.
12. As the owner, I want “recorded” to mean backed by a confirmed fact or event after a neighbourhood query, so that answers are never text-match theatre.
13. As the owner, I want “not recorded” when that query finds nothing, so that gaps are honest.
14. As the owner, I want proposed items never in counts, sums, or date math, so that unconfirmed noise cannot change totals.
15. As the owner, I want answers to mention proposals only as “unconfirmed: …”, so that I am not misled.
16. As the owner, I want corrections to supersede the old confirmed fact, so that history remains and points at the replacement.
17. As the owner, I want conflicting confirmed facts shown as conflicts, so that nothing is silently resolved.
18. As the owner, I want people, money, ownership, and document/email extracts to require my confirmation, so that sensitive writes stay under my control.
19. As the owner, I want source/event links to existing confirmed entities and status changes I state to auto-confirm with undo, so that routine linking is fast.
20. As the owner, I want my manual edits to be confirmed with the edit as the source, so that my corrections stick.
21. As the owner, I want one confirmation card per source with checkboxes, so that I review a batch once.
22. As the owner, I want unanswered cards in a review queue with age and source, so that I am not re-prompted forever.
23. As the owner, I want close names to propose a merge (“this is X?”), so that duplicates are not created silently.
24. As the owner, I want new people from my typed messages to be proposed, so that nothing becomes a confirmed person without me.
25. As the owner, I want remove/unlink to be my confirmed action with undo, so that undoing a link is safe.
26. As the owner, I want event→project promotion to need confirmation, so that kind changes are deliberate.
27. As the owner, I want a vision to own zero or more projects as linked entities, so that aspiration and execution stay distinct.
28. As the owner, I want vision answers to roll up linked projects and show project progress beside vision stage, so that mismatches are visible.
29. As the owner, I want vision stage set only by me, so that the system never invents how far a vision has gone.
30. As the owner, I want a shared name to resolve to the vision with its projects unless I clearly mean one project, so that ambiguous names ask instead of guessing.
31. As the owner, I want projects without visions and visions without projects, so that either can exist alone.
32. As the owner, I want events, payments, and sources to attach to projects, places, and people, so that neighbourhood queries work across kinds.
33. As the owner, I want money facts with amount, currency, direction, and original amount text, so that “2.4M” and “milioni mbili” stay evidenced.
34. As the owner, I want “paid toward” to count a purchase once, so that partial payments do not double-count.
35. As the owner, I want sums only within one currency unless I confirm FX, so that totals are not invented.
36. As the owner, I want default currency only as a proposal pre-fill, so that currency is never silently confirmed.
37. As the owner, I want diary sources sealed from models, search, digest, nudges, bridge, and logs, so that sealed text only lives in encrypted backups.
38. As the owner, I want journal entries as normal sources with per-entry Altimetrix share default off, so that diary and journal stay distinct.
39. As the owner, I want the Altimetrix bridge async and non-blocking, so that saves and answers never wait on the bridge.
40. As the owner, I want outbound bridge to send events/documents, confirmed people only (else “someone”), and shared journal only, so that unconfirmed people and diary never leak.
41. As the owner, I want inbound Altimetrix context only when answering, so that saves never pull emotional context into writes.
42. As the owner, I want Altimetrix proposals to go through normal confirmation, so that the bridge cannot write truth alone.
43. As an implementer, I want one understand step for typed text, questions, email, documents, and journal, so that intake is not a forest of phrase routes.
44. As an implementer, I want understand evaluated by recall/precision/zero-wrong-person, so that model variance does not break CI on exact strings.
45. As an implementer, I want answer/operations as pure code with exact tests, so that regressions are deterministic.
46. As an implementer, I want confirmation tested at the proposal boundary, so that graph mutations are exact without mocking the model.
47. As an implementer, I want Stage 0.5 as the shared contract, so that understand and answer speak the same shape.
48. As an implementer, I want family golden and prod golden to pass at every stage, so that prod stays working through the rebuild.
49. As an implementer, I want a separate agent to build a synthetic cross-domain life (business, vehicle, loan, community role), so that generality is proven without personal data in git.
50. As an implementer, I want discovery as background proposals with evidence for me to confirm or dismiss, so that the graph can grow without silent writes.
51. As an implementer, I want lexicons only as safety guards on writes, so that understanding is not phrase-table driven.
52. As an implementer, I want shadow-run understand on dev or a capped sample, so that prod is not flooded with dual writes during Stage 1.
53. As the owner, I want lookup/count/sum/date/path/cite through one operations surface, so that person, project, and place questions share one path.
54. As the owner, I want timeline, vision, digest, and missing-links behavior to agree on date math and citations, so that paths stop disagreeing.
55. As the owner, I want agents on personal only and my merge/deploy rules unchanged, so that the rebuild does not change ops ownership.

## Implementation Decisions

- **Stage 0.5 — data shape (shared contract):** One model for entities, relations (links), and facts/events with evidence, source citations, truth status, and (for events/projects) lifecycle status. Migrate existing events, person entities, relationships, and vision `connectedEntities` into that shape via adapters; keep existing APIs stable behind a compatibility layer during cutover.
- **Seam 1 — Understand:** Input = source (and read-only confirmed context for name resolution). Output = proposals only (`proposed` entities, events, facts, links) with evidence snippets and source ids. May call models. Must not write `confirmed` truth. Covers statements, questions-as-intake cues, email, documents, journal (not diary). Diary sources are never passed to understand.
- **Seam 2 — Answer / operations:** Input = confirmed graph (+ optional unconfirmed for “unconfirmed: …” mentions only). Operations: `resolve_subjects`, `query_neighbors`, `aggregate(count|sum|…)`, `date_math`, `path_between`, `cite_records`, recorded/not-recorded. No model calls in this seam.
- **Confirmation boundary:** One card per source; checkbox per proposal; unanswered → review queue (age + source); no repeat prompts. Actions: confirm, reject, merge, promote event→project, unlink with undo. Auto-confirm+undo rules per ADR 0002. Deterministic; tests assert resulting graph state.
- **Discovery:** Background job produces proposals with evidence into the same confirmation path; never silent confirm for people/money/ownership/document extracts.
- **Lexicons:** Retained only in write-path guards (unsupported-family, status-as-node, money-as-node, etc.). Not used as the primary understand engine.
- **Feature flags / shadow:** Stage 1 shadow-run understand on `dira_dev` or capped sample; dual-compare logs; no user-visible cutover until stages pass goldens.
- **Pass criteria (every stage):** Family golden passes; prod golden passes; ≥95% factual answers via operations with citations after cutover; no silent sensitive auto-links.
- **Out-of-band open items (do not block Stage 0.5):** Vision stage enum names; close-name merge threshold policy; CONTEXT→GLOSSARY rename; source permanent-delete vs prod archive-never-delete interaction.
- **Modules (conceptual):** Understanding service; operations/query service; confirmation/review service; migration adapters from current event/entity/relationship/vision links; discovery worker; eval harness; golden harness. Prefer consolidating existing answer handlers behind operations rather than adding parallel routes.
- **Respect ADRs:** 0001–0014 as settled in grilling (`CONTEXT.md`).

## Testing Decisions

- **Good tests** assert external behavior at the agreed seams: given sources/graph state and actions, assert proposals (eval metrics) or answers/graph outcomes (exact). No tests of private helpers or regex lists as the contract.
- **Understand:** Eval suite with fixtures (synthetic + anonymised patterns). Score recall, precision, and **zero wrong-person** (assigning a fact to the wrong entity fails the suite). Thresholds are explicit and versioned; flaky exact strings are not required.
- **Confirmation:** Exact TDD at the boundary — propose set in, user actions in, graph state out (statuses, merge survivor, promotion, undo).
- **Answer / operations:** Exact TDD; fixtures build confirmed graphs only; assert reply content, citations, counts/sums/dates/paths, recorded/not-recorded; **no network / no model**.
- **Harness:** Family golden and prod golden run at every stage; synthetic cross-domain suite owned by a separate agent, committed without personal data.
- **Prior art:** Existing graph tests and golden scripts; extend rather than invent a second test philosophy. Prefer highest seam (understand eval, confirmation boundary, operations API) over unit tests of retired phrase gates.

## Out of Scope

- Implementing tickets (this publish is the spec only).
- Renaming `CONTEXT.md` to `GLOSSARY.md`.
- Locking the vision stage enum.
- Changing merge/deploy ownership or prod data-change procedure (already settled).
- Sending diary text to models or enabling diary-theme advisor mode.
- Replacing Altimetrix product behavior beyond the bridge rules already in ADR 0013.
- Splitting people-grounding into per-relation modules (explicitly rejected).
- Exact-assert CI on raw model understand output.

## Further Notes

- Effort and staging remain as in `docs/GENERALITY_AUDIT.md` (Stage 0 → 0.5 → 1 understand shadow → 2 operations → 3 discovery → 4 cutover), with family/prod golden at every stage and shadow-run capped.
- When `/to-tickets` runs, tickets should be vertical tracer bullets that respect the two seams and the confirmation boundary, with Stage 0.5 unblocking both.
- Vocabulary: use `CONTEXT.md` terms only — source, entity, event, fact, link, vision, project, place, suggestion, confirmation; never “record” as a domain noun.
