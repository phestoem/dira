# Domain rebuild: understand → confirm → answer

Status: draft — pending my review

## Problem Statement

DIRA’s personal scope works, but understanding and answering are tangled in dozens of phrase gates, relation-specific handlers, and parallel read paths. The same question can get different answers depending on whether Home, the advisor, the digest, or a vision/timeline path runs. Lexicons decide meaning; the model invents when code does not catch a phrasing; “recorded” is not always backed by a confirmed fact or event with a cited source. Rebuild work must follow the settled domain model (sources, entities, events, facts, links; confirmation tiers; vision owns projects) without breaking prod: family golden and prod golden must pass at every stage.

## Solution

Introduce a shared data shape (Stage 0.5), then two seams split at the proposal boundary:

1. **Understand** — model-assisted, eval-scored (not exact asserts):
   - **Intake:** immutable **source** in → **proposals** out (entities, events, facts, links, each with evidence and truth status `proposed`).
   - **Questions:** model turns a question into a **query plan** (subjects + operations). Eval scores right subjects and right operations.
2. **Answer / operations** — **confirmed** graph state + query plan in → answer out. Pure code runs the plan (`lookup`, `count`, `sum`, `date`, `path`, `cite_sources`, recorded / not recorded). Exact TDD; no model calls. **Answer wording uses code templates** filled only from operation results and citations — not free model phrasing on the answer path.

**Confirmation** sits on the boundary: proposals → confirmed (or rejected / superseded) state; one card per source; merge and promote; deterministic tests at that boundary. Goldens (family + synthetic cross-domain) are the harness, not a third seam. Lexicons remain only as write-path safety checks. Discovery (background proposals with evidence) and Altimetrix/diary rules from the ADRs apply.

**First tracer slice:** typed statement → proposal → confirmation card → confirmed fact → exact answer with citation (through operations). That vertical path proves Stage 0.5 + both seams before broader intake kinds.

## Seams (agreed)

| Seam | Input | Output | Kind of test |
| --- | --- | --- | --- |
| Understand (intake) | Source (+ prior confirmed context for resolution) | Proposals with evidence | Eval: recall, precision, zero wrong-person |
| Understand (question → plan) | Question (+ confirmed context) | Query plan (subjects + operations) | Eval: right subjects, right operations |
| Confirmation (boundary) | Proposals + user actions | Confirmed / rejected / superseded / merged graph | Exact TDD |
| Answer / operations | Confirmed graph + query plan | Templated answers + source citations | Exact TDD, no model |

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
44. As an implementer, I want question understand to emit a query plan (subjects + operations), so that answering stays pure code.
45. As an implementer, I want understand evaluated by recall/precision/zero-wrong-person (and plan subject/operation scores for questions), so that model variance does not break CI on exact strings.
46. As an implementer, I want answer/operations as pure code with exact tests and templated wording from operation results, so that regressions are deterministic.
47. As an implementer, I want confirmation tested at the proposal boundary, so that graph mutations are exact without mocking the model.
48. As an implementer, I want Stage 0.5 as the shared contract, so that understand and answer speak the same shape.
49. As an implementer, I want migrated user-confirmed and manually edited items to stay confirmed, and auto-extracted items to become proposed, so that migration does not launder unreviewed extracts into truth.
50. As an implementer, I want the first tracer slice (typed statement → proposal → card → confirmed fact → cited answer) delivered first, so that the full loop is proven early.
51. As an implementer, I want family golden and prod golden to pass at every stage, so that prod stays working through the rebuild.
52. As an implementer, I want a separate agent to build a synthetic cross-domain life (business, vehicle, loan, community role), so that generality is proven without personal data in git.
53. As an implementer, I want discovery as background proposals with evidence for me to confirm or dismiss, so that the graph can grow without silent writes.
54. As an implementer, I want lexicons only as safety guards on writes, so that understanding is not phrase-table driven.
55. As an implementer, I want shadow-run understand on dev or a capped sample, so that prod is not flooded with dual writes during Stage 1.
56. As the owner, I want lookup/count/sum/date/path/cite_sources through one operations surface, so that person, project, and place questions share one path.
57. As the owner, I want timeline, vision, digest, and missing-links behavior to agree on date math and citations, so that paths stop disagreeing.
58. As the owner, I want agents on personal only and my merge/deploy rules unchanged, so that the rebuild does not change ops ownership.

## Implementation Decisions

- **Stage 0.5 — data shape (shared contract):** One model for entities, relations (links), and facts/events with evidence, source citations, truth status, and (for events/projects) lifecycle status. Migrate existing events, person entities, relationships, and vision links via adapters; keep existing APIs stable behind a compatibility layer during cutover.
- **Stage 0.5 — migration truth mapping:** Items the user confirmed or manually edited migrate as **`confirmed`**. Anything auto-extracted (no user confirm/edit) migrates as **`proposed`**.
- **First tracer slice:** Typed statement → proposal(s) → one confirmation card → confirmed fact → question answered via operations with **cite_sources** (exact templated answer). This is the first vertical deliverable after Stage 0.5.
- **Seam 1 — Understand (intake):** Source (+ read-only confirmed context) → proposals only (`proposed` entities, events, facts, links) with evidence and source ids. May call models. Must not write `confirmed` truth. Covers statements, email, documents, journal (not diary). Diary sources are never passed to understand.
- **Seam 1 — Understand (question → plan):** Question (+ confirmed context) → **query plan** naming subjects and operations. Eval scores subject correctness and operation correctness. The plan is the only model output on the ask path.
- **Seam 2 — Answer / operations:** Confirmed graph + query plan → run operations in pure code: `resolve_subjects`, `query_neighbors`, `aggregate(count|sum|…)`, `date_math`, `path_between`, `cite_sources`, recorded/not-recorded. **Wording = code templates** over operation results and citations. No model calls in this seam; no free-form model phrasing of answers.
- **Confirmation boundary:** One card per source; checkbox per proposal; unanswered → review queue (age + source); no repeat prompts. Actions: confirm, reject, merge, promote event→project, unlink with undo. Auto-confirm+undo rules per ADR 0002. Deterministic; tests assert resulting graph state.
- **Discovery:** Background job produces proposals with evidence into the same confirmation path; never silent confirm for people/money/ownership/document extracts.
- **Lexicons:** Retained only in write-path guards. Not used as the primary understand engine.
- **Feature flags / shadow:** Stage 1 shadow-run understand on `dira_dev` or capped sample; dual-compare logs; no user-visible cutover until stages pass goldens.
- **Pass criteria (every stage):** Family golden passes; prod golden passes; no silent sensitive auto-links. After cutover, ≥95% of factual answers via operations with citations (definition below).
- **Out-of-band open items (do not block Stage 0.5):** Vision stage enum names; close-name merge threshold policy; CONTEXT→GLOSSARY rename; source permanent-delete vs prod archive-never-delete interaction.
- **Modules (conceptual):** Understanding service (intake proposals + question→plan); operations/query service; confirmation/review service; migration adapters; discovery worker; eval harness; golden harness. Prefer consolidating existing answer handlers behind operations rather than adding parallel routes.
- **Respect ADRs:** 0001–0014 as settled in grilling (`CONTEXT.md`).

## Testing Decisions

- **Good tests** assert external behavior at the agreed seams: given sources/graph state and actions, assert proposals or plans (eval metrics) or answers/graph outcomes (exact). No tests of private helpers or regex lists as the contract.
- **Understand (intake) — initial thresholds:** Eval suite with fixtures (synthetic + anonymised patterns). Metrics are the **mean of 3 runs**. Pass when: **recall ≥ 85% overall**; **no domain below 70% recall**; **zero wrong-person** (any fact/event/link assigned to the wrong entity fails the suite). Precision is reported and versioned; raise floors later without changing the seam.
- **Understand (question → plan):** Eval scores **right subjects** and **right operations** against labeled plans; same mean-of-3-runs rule; wrong subject that would bind an answer to the wrong person counts as wrong-person.
- **≥95% via operations (post-cutover metric):** Of factual questions in the combined golden + synthetic harness in a release window, the fraction whose answer path is **operations-only** (templated from operation results + `cite_sources`, no model on the answer path) must be **≥ 95%**. The remaining ≤5% may be clarify/defer or explicitly flagged non-factual paths — not silent model answers claiming recorded facts. Measured by path telemetry on the harness runs, not by self-report.
- **Confirmation:** Exact TDD at the boundary — propose set in, user actions in, graph state out (statuses, merge survivor, promotion, undo).
- **Answer / operations:** Exact TDD; fixtures build confirmed graphs only; assert templated reply, source citations, counts/sums/dates/paths, recorded/not-recorded; **no network / no model**.
- **First tracer slice:** One end-to-end exact test (statement → confirm → ask) plus the understand eval cell for that statement class.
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
- Model-authored answer prose on the operations path.

## Further Notes

- Effort and staging remain as in `docs/GENERALITY_AUDIT.md` (Stage 0 → 0.5 → 1 understand shadow → 2 operations → 3 discovery → 4 cutover), with family/prod golden at every stage and shadow-run capped. First tracer slice lands as soon as Stage 0.5 + minimal understand/confirm/operations exist.
- Tickets live under `docs/tickets/domain-rebuild/issues/` (01a–16). All are **draft — pending January review**, not ready-for-agent. Typed-statement tracer is ticket 02; Stage 0.5 is 01a expand (dev) then 01b migrate (prod ADR procedure).
- Vocabulary: use `CONTEXT.md` terms only — source, entity, event, fact, link, vision, project, place, suggestion, confirmation; never “record” as a domain noun. Citations are **sources** (`cite_sources`).
