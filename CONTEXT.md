# Context Vocabulary

> Settled in grilling (agenda complete). Remaining open items listed at the bottom.

## Settled

- **Source**: An immutable intake unit: verbatim text or file, with a received-at time. Every intake is stored as a source. Facts and events cite their source(s). A source may yield events, facts, and entity mentions — or nothing — and still stays stored.
- **Event**: Something that happened or is planned, with a time. Not every source produces an event. An event has happened-at (with precision: day, month, or year — never an invented day), **truth status** (proposed/confirmed/…), and **lifecycle status** (planned/in_progress/done/cancelled). One event can have many sources; one source can yield many events.
- **Fact**: A lasting statement derived from source(s) (ownership, relationships, amounts, and similar). Facts cite source(s). Distinct from events: facts persist; events are timed occurrences or plans. A fact is **true for answers** only when **confirmed**. **Proposed** facts always carry evidence and source citation but never count as recorded; answers may say “unconfirmed: …” only. Proposed facts never enter counts, sums, or date math. **Rejected** stays for audit and is never used as truth. **Superseded** is a prior confirmed fact kept after a correction, pointing at its replacement. Two confirmed facts that conflict are shown as a conflict for you to resolve — never silently.
- **Entity**: A distinct thing that can be referred to across multiple sources, events, and facts (a person, place, project, and similar). Mentions in a source may resolve to entities. A “person record” in the UI means the **person entity** (their dossier / page), not a separate type. **Record** is not a domain noun.
- **Recorded / not recorded** (user-facing wording only): **Recorded** means backed by a confirmed fact or event that cites its source(s). **Not recorded** means no confirmed fact or event supports the claim after querying the relevant entity’s neighbourhood. Never decided by text matching alone.

## Confirmation tiers (closed)

- **Need your confirmation**: facts about people (identity, relationships, life dates), money, ownership; anything from documents or email; **new entities** (including people from your own typed messages); **event→project promotion**; **proposed merges** when a name is close to an existing entity (“this is X?” — never silently create a duplicate); removing/unlinking (your action, with undo).
- **Auto-confirmed with undo**: links of a source/event to an existing **confirmed** entity; status changes you state directly (including vision stage).
- **Manual edits** you make are confirmed; the edit itself is the source.
- **Batching**: one confirmation card per **source**, checkbox per proposed item. Unanswered cards go to the **review queue** with age and source; no repeated prompts for the same proposals.
- **Diary** (sealed): stored sources with visibility `sealed`. Never evidence for facts/events/links; never sent to any model or external service (no extraction, embeddings, or summaries); excluded from search, digest, nudges, the Altimetrix bridge, and logs; included in **encrypted backups only**. Unsealing / quoting into a normal source is an explicit new source, not a silent flip. Advisor “themes from diary” stays **off**; turning it on would send diary text to a model and must be an explicit, named choice.
- **Journal** ≠ diary: journal entries are **normal sources**. Reflections with no facts yield no facts. A journal entry goes to Altimetrix only when its **per-entry share** toggle is on (default **off**).

- **Link**: A relationship between two entities or between an entity and a source, event, or fact. Links share **truth status** with facts and events.
- **Status (two axes)**:
  - **Truth status** (facts, links, and events): `proposed` · `confirmed` · `rejected` · `superseded`. Events extracted from documents need confirming like facts. `superseded` is truth, not lifecycle.
  - **Lifecycle status** (events; later projects): `planned` · `in_progress` · `done` · `cancelled`. Progress such as “~70%” is a **fact** attached to an `in_progress` event, not a status value. A `planned` event past its date is **not** assumed done — it is flagged for you (“did this happen?”).
  - **Source**: `stored` · `archived`; never edited; you may delete permanently. Diary **sealing** is visibility, not status.
  - **Entity**: `active` · `merged` (points at survivor) · `archived`.

- **Suggestion**: A proposed fact, link, event, entity, or merge awaiting confirmation (truth status `proposed`).
- **Confirmation**: Your explicit acceptance (or an auto-confirm+undo rule) that moves something to `confirmed`.
- **Vision**: A durable intended future. Stage is set only by you, never derived from projects. May have zero or more linked projects. Answers may show project progress beside the vision so mismatches stay visible.
- **Project**: Bounded work over time toward a goal (several events and/or payments). Events, payments, and sources attach to projects (and to places/people). A project may exist without a vision. An event can later be **promoted** to a project, keeping its sources and links. Lifecycle uses the event-style axis (`planned` / `in_progress` / `done` / `cancelled`).
- **Vision ↔ project**: Linked entities, not one dual row. A shared name resolves to the **vision with its projects**, unless the question clearly targets one project; if unclear, ask. Vision answers **roll up** across linked projects.
- **Place**: A location that entities, events, and sources can attach to.

## Ops (settled)

- Agents commit/push only to **`personal`** (any machine); pull before work, push when done.
- **You** merge to **`main`** from your terminal; agents never push `main` (hook blocks even with approval).
- **Deploy**: agent may run the deploy script only when asked in that turn, after your merge — backup, `/health`, prod readonly golden, report. Approval does not carry over.
- Prod secrets / `.env`: agents draft commands; you apply them.

## Prod data changes (settled)

1. Backup first (database + uploads archive).
2. Dry run against **prod read-only**, listing exact changes (`id`, old → new). Dev copies may be stale — do not trust them as the apply list.
3. Your explicit yes to that list, in that turn.
4. Apply in **one transaction**, matched by **id and current value**; if anything changed since the dry run, write nothing.
5. Read-only verification, then prod golden (family golden if people touched).
6. Log changes, backup file, and commit in `PROGRESS.md`.

Also: agents **archive, never delete**, prod data or uploaded files. Read-only prod queries for investigation are allowed.

## Altimetrix (settled)

- **Altimetrix** = emotional / reflective context; **DIRA** = operational life graph.
- **DIRA → Altimetrix**: events and documents flow; people only as **confirmed** entities (unconfirmed as “someone”); journal only with per-entry share toggle (default off); **diary never**. Behind flags `DIRA_BRIDGE` and `DIRA_BRIDGE_JOURNAL`.
- **Altimetrix → DIRA**: read-only context fetched **only when answering**, never during saves. Never writes facts/events/links; may send **proposals** through normal confirmation.
- Bridge is **async with retries**; failure never blocks a save or an answer.
- DIRA answers do not invent Altimetrix content not fetched for that turn. Account link/unlink is your action; credentials in env you apply.

## Time rules (settled)

- **received-at** belongs to sources only.
- **happened-at** belongs to events only; store as **(value, precision)** with precision ∈ `{day, month, year}`; never invent a day (or month) when unknown.
- **Ranges**: start and end, each with its own precision.
- **Approximate** dates (“around 2010”) carry an `approximate` flag; never forced to a specific day or month.
- **Relative** dates (“yesterday”, “last month”) resolve against the source’s **received-at** in the account **home timezone** (a user setting you can change); keep the original phrase as evidence and store which zone was used for that resolution.
- Comparisons use the coarser shared precision. Never treat received-at as happened-at.

## Money rules (settled)

- Store **amount + currency** as stated; keep original amount text as evidence (e.g. “2.4M”, “milioni mbili”); store **direction** (`paid` / `received` / `owed`).
- “Paid toward” a purchase counts that purchase **once** (not double-counted with the full price).
- Sums only within one currency unless you supply an explicit rate or a confirmed FX fact; otherwise report per currency or say conversion isn’t recorded.
- A **default currency** may pre-fill a **proposal** for you to confirm; it never silently fills currency on a confirmed fact.

## Open (not on agenda / still to decide)

- **Vision stage enum**: which named stages you set (current product uses values like seed/forming/active/held/released — not locked in grilling).
- **Source permanent delete vs archive**: sources allow permanent delete; prod rule is archive-never-delete for prod data/files — confirm how user-deleted sources interact with backups and audit.
- **GLOSSARY.md rename**: skills prefer `GLOSSARY.md`; this file remains `CONTEXT.md` until you ask to rename.
- **Implementation tickets**: generality rebuild stages (0.5 data shape, understanding, operations, discovery) not ticketed yet.
- **Close-name merge threshold**: “close to an existing entity” needs a concrete matching policy when coding.
