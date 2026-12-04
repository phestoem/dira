# Generality Audit

Scope: every understanding and answering path on `personal`: router, advisor, Home, people grounding, statement
parsing, digest, document and journal intake, the write-path guards, and everything added since the personal scope
began (`570df39`).

## 0) Baseline and counting rules

- Tree: `/opt/qusaz/dira-dev`, branch `personal`. `api/src` as of `36a5b71`, its last change; HEAD at the
  time of the scan was `d7db363`.
- Scan: all 54 `.js` files under `api/src`, 16,733 lines, parsed with a JavaScript parser (acorn), not grepped.
- What the previous revision missed: it scanned a tree without `visionReview.js` and `missingLinks.js`. Both are
  here, together with 13 other services added since `570df39`: `focus.js`, `timeline.js`, `holdings.js`,
  `followUp.js`, `peopleLinks.js`, `savedSummary.js`, `userPlaces.js`, `graph/statedConnections.js`,
  `graph/statedDates.js`, `modelStatus.js`, `flags.js`, `uploadStore.js`, `metrics.js`. 20 existing files changed
  in that time.
- Also corrected: focus questions are `focus.js` (`isFocusQuestion`), not `lifeAdvisor.suggest()`. Missing links
  are a code operation (`missingLinks.js`), not a prompt template.

Counting rules, so the totals can be recounted the same way:

| Item | Counted when |
|---|---|
| regex literal | any regex literal or `new RegExp("…")` with a literal pattern |
| word regex | its pattern, with character classes and escapes removed, holds a literal word of 3+ letters |
| word gate | a word regex whose pattern alternates between 2+ words |
| word list | an array or Set of 3+ strings, or an object of 3+ word keys with string values, whose words are language a person types. Schema values (entity types, statuses, spaces, field names, option keys) are counted apart |
| handler | a function or named constant that decides how a message, question or record is treated, or builds a code answer for one kind of question. Listed by hand in section 1 |

Each word regex gets a **layer** from the file it lives in and a **topic** from what it matches. Its **verdict**
follows from those two:
- **Specific**: in an answer, routing or statement-parsing file; it decides a path or reads one phrasing.
- **Safety**: in a write-path guard file.
- **Mixed**: in the digest.
- **Format**: dates, model output, grammar, model errors or plumbing, wherever it lives.

| Layer | Files |
|---|---|
| answer | `peopleGrounding`, `lifeAdvisor`, `visionReview`, `timeline`, `focus`, `holdings`, `missingLinks` |
| routing | `intentRouter`, `routes/home`, `followUp`, `commandInterpreter` |
| statement | `familyStatement`, `statedConnections`, `statedDates`, `relationshipTypes`, `contextEngine`, `fileProcessor`, `peopleLinks`, `userPlaces` |
| guard | `graphQuality`, `relationshipExtractor`, `entityResolver`, `graph/rebuild` |
| digest | `digestService` |
| plumbing | `modelStatus`, `metrics`, `uploadStore`, `routes/email`, `savedSummary`, other routes and config |

57 word regexes matched no topic rule. Each was placed by hand: model-output parsing, command grammar, list
splitting, a single kinship or event word.

## 1) Verified inventory

### Totals

| Measure | Count |
|---|---|
| Files / lines | 54 / 16,733 |
| Regex literals | 577 |
| Word regexes | 362 |
| Word gates (alternations) | 264. The scanner finds 267 alternations; 3 are format only: ordinal suffixes ×2 and an `in <Place>` capture |
| Word lists (language) | 37, plus 12 stop-word lists and 7 format lists. 84 schema/config lists are not counted |
| Handlers | 72, plus 7 separate name matchers |

Word regexes by verdict: **specific 267**, safety 37, mixed 4, format 54.
Word gates by verdict: **specific 195**, safety 33, mixed 3, format 33.

Word regexes by layer: answer 128, routing 95, statement 85, guard 42, format/plumbing 8, digest 4.

Word regexes by topic:

| Topic | Word regexes | Gates |
|---|---|---|
| kinship (relation words, English + Swahili) | 105 | 72 |
| relation vocabulary (`relationshipTypes` predicate synonyms) | 41 | 35 |
| vital events (born, died, married …) | 28 | 19 |
| money and currency | 28 | 27 |
| question forms | 21 | 14 |
| correction / follow-up / confirm phrasing | 18 | 12 |
| model output parsing (JSON fences, think tags, …) | 16 | 2 |
| grammar (articles, list splitting) | 15 | 12 |
| property and land | 12 | 12 |
| dates | 12 | 11 |
| vision and progress | 12 | 10 |
| command forms (mark / move / link / merge …) | 11 | 5 |
| trip and building work | 8 | 7 |
| status words | 7 | 5 |
| pronouns | 6 | 4 |
| self (`i`, `me`, `mimi`, …) | 5 | 5 |
| model errors | 5 | 4 |
| answer text, documents, file fields, event verbs | 10 | 6 |
| focus, missing links | 2 | 2 |

### Per file (files with any word regex or word list)

| File | Lines | Word regexes | Gates | Word lists | Layer |
|---|---|---|---|---|---|
| `graph/peopleGrounding.js` | 1,038 | 87 | 50 | 25 | answer |
| `intentRouter.js` | 979 | 51 | 40 | 0 | routing |
| `graph/relationshipTypes.js` | 215 | 42 | 37 | 0 | statement |
| `commandInterpreter.js` | 1,726 | 32 | 18 | 2 | routing |
| `graph/familyStatement.js` | 359 | 25 | 17 | 1 | statement |
| `graph/graphQuality.js` | 565 | 19 | 17 | 1 | guard |
| `visionReview.js` | 343 | 14 | 13 | 2 | answer |
| `graph/relationshipExtractor.js` | 898 | 13 | 11 | 1 | guard |
| `timeline.js` | 162 | 13 | 12 | 0 | answer |
| `routes/home.js` | 1,277 | 11 | 8 | 0 | routing |
| `graph/entityResolver.js` | 401 | 8 | 7 | 0 | guard |
| `lifeAdvisor.js` | 878 | 6 | 4 | 0 | answer |
| `holdings.js` | 129 | 6 | 5 | 3 | answer |
| `fileProcessor.js` | 359 | 6 | 5 | 0 | statement |
| `graph/statedConnections.js` | 92 | 4 | 4 | 1 | statement |
| `graph/statedDates.js` | 130 | 4 | 3 | 0 | statement |
| `contextEngine.js` | 1,071 | 4 | 3 | 0 | statement |
| `digestService.js` | 669 | 4 | 3 | 0 | digest |
| `modelStatus.js` | 68 | 4 | 3 | 0 | plumbing |
| `graph/rebuild.js` | 482 | 2 | 1 | 0 | guard |
| `focus.js` | 139 | 1 | 1 | 0 | answer |
| `followUp.js` | 130 | 1 | 1 | 0 | routing |
| `missingLinks.js` | 168 | 1 | 1 | 1 | answer |
| `metrics.js`, `routes/email.js`, `uploadStore.js` | | 4 | 0 | 0 | plumbing |

`peopleGrounding.js` holds 87 of the 362 word regexes and 25 of the 37 word lists. Within it the same three-word
lists recur: `wife/husband/spouse` 6 times, `father/mother/parent` 4 times, `child/son/daughter` 4 times.

### Handlers (72)

**A. Question routes (19).** Each sends a question to one code path, in this order in `lifeAdvisor.chat()`:
- `resolvePronouns` → `isPeopleQuestion` → `usesRecordedAnswer` → `answerPeopleQuestion`. Inside it there are 8
  inline branches: family tree, spouse, parents, father, mother, children, sibling births, siblings.
- `isFocusQuestion` (focus.js)
- `isMissingConnectionsQuestion` (missingLinks.js; Home checks it first)
- `isVisionReview`, `isVisionQuestion` (visionReview.js)
- `isTimelineQuestion` (timeline.js)
- `isPropertyListQuestion` (holdings.js), and `HOLDINGS_QUESTION` in lifeAdvisor for the model path
- commands: `looksLikeSystemDateFix`, and the `queryFlags` aggregation (count / sum / list)

Count: 11 functions or constants plus 8 inline branches.

**B. Message gates (21).** They decide how a turn is treated before or around the router:
- `isRelationshipStatement`, `namesPersonWithRole` (familyStatement)
- `isPlainFeeling`, `rejectsCorrection`, `isConversationCorrection`, `isNoiseReply`, `clarifiesPreviousAnswer`,
  `isFreshQuestion`, `contradictsAnswer`, `looksLikeNewEvent`, `heuristic`, `heuristicFacts` (intentRouter)
- `heuristicClassify` (commandInterpreter)
- `looksRelational`, `messageMentions`, `isBareDismissal`, `previousWasQuestion` (home)
- `looksLikeContinuation` (followUp)
- `progressFacts` (visionReview: a progress statement becomes a card)
- `proposeParentConnections` (statedConnections)
- `findStatedDates` (statedDates)

**C. Code answers (21).** Each builds the reply for one kind of question:
- 9 in peopleGrounding: `familyTreeAnswer`, `spouseAnswer`, `parentsAnswer`, `parentRoleAnswer`,
  `siblingAnswer`, `siblingBirthAnswer`, `childrenAnswer`, `compoundPeopleAnswer`, `chainedPeopleAnswer`
- `focusFallback`, `missingLinksText`, `visionAnswer`, `timelineAnswer`, `holdingsAnswer`, `statedDatesLine`
- `recordsReply` (the reply when no model answers)
- 4 Home cards: `missingLinksCard`, `visionProgressCard`, `proposedConnectionsCard`, `relationshipCard`

**D. Question rewriters (4).** `resolvePronouns`, `resolvePeopleFollowUp`, `contextualQuestion`, `parseChain`.

**E. Record classifiers by words (7).** `kindFrom` and `isTrip` (timeline); the title kind and `isTripRecord`
(digest); `guessedSpendingKind` (visionReview); `holdingMentions` (holdings); `missing` checklists (timeline,
shared by the digest and the vision answer).

**Name matchers (7 separate implementations).**
- `peopleLinks.nameKeys`: accent-folded; a first name only when it is unique among confirmed people
- `missingLinks.entityKeys`: a first name only when no other record's name contains it
- `visionReview.nameKeys` / `nameRuns`: the distinctive run of a title
- `peopleGrounding` `samePerson` / `namesMatch`
- `userPlaces.placesIn`
- `commandInterpreter` `wordMatch` / `scoreName`
- `entityResolver`

Already general, kept as mechanisms: `savedSummary` (reads the stored record back), `userPlaces` (place words come
from the user's own records, not a list in source), `focusContext` (date sections), `missing` (shared), `flags`,
`modelStatus`.

### Duplicated vocabularies (verified)

| Vocabulary | Copies | Difference today |
|---|---|---|
| trip / work words | `digestService.js:303-304`, `timeline.js:33-34` | Same words. The digest uses the `i` flag, the timeline lower-cases first |
| property / land words | `holdings.js:16`, `lifeAdvisor.js:506-507`, `visionReview.js:125` | The vision answer counts `ardhi`, `mashamba`, acres and hectares as land. The property list and the advisor's property context do not |
| self words | `entityResolver.js:325`, `graphQuality.js:354` take `myself`, not `my`. `rebuild.js:264`, `relationshipExtractor.js:132,419` take `my`, not `myself` | Who counts as "me" depends on the path |
| currency codes | `fileProcessor.js:7-9` (8 codes). `graphQuality.js:525-527` and `relationshipExtractor.js:701-734` (5 codes) | GBP, UGX and RWF are read from files but not seen by the value guards |
| death words | `statedDates.js:14`, `familyStatement.js:165,181`, `graphQuality.js:364` | Only the guard knows `alifariki`. Only statedDates knows `passed on`, `deceased` and `buried` |
| marriage words | `statedDates.js:15`, `peopleGrounding.js:663,681` | Only peopleGrounding counts `engaged` and `joined me` |
| month names | 4 lists, 6 regexes | Format only |
| stop words | 12 lists | Each path keeps its own |

## 2) General vs specific verdict

- **Keep**
  - Write-path guards (37 word regexes, safety) as checks, not understanding.
  - Code that computes from records: dates, sums per currency, the `missing` checklists, the digest windows.
  - `userPlaces`: words from the user's records instead of lists in source. It is the pattern to copy.
  - One correction / follow-up decision point.
- **Consolidate**
  - Kinship: 105 word regexes across 9 files (peopleGrounding 65, familyStatement 15, intentRouter 8,
    entityResolver 7, and 2 each in home, contextEngine, graphQuality, statedConnections, lifeAdvisor). Add 25 word
    lists, 23 of them in peopleGrounding, plus the 41 relation-vocabulary regexes in relationshipTypes.
  - The 7 name matchers into one.
  - The duplicated vocabularies in the table above, until they are retired.
  - The 19 question routes into one understanding step plus operations (section 4).

## 3) Person / project / place read paths and where they disagree

### Person reads

1. `lifeAdvisor.chat()` → `answerPeople`: the code answer when `usesRecordedAnswer` passes, else one model call
   with the people context. Dates come only from records; names and roles also come from event text.
2. `peopleLinks`: a person counts when they have a confirmed relationship to another record. Used when saving
   events and journal entries, and by the bridge.
3. `missingLinks`: any person record that is not merged or archived. **Disagrees with 2:** missing links can
   propose linking a person whom automatic linking would never link. Every suggestion is unticked and only a
   confirm writes, so ADR 0002 holds, but the two paths disagree about who counts.
4. `statedConnections`: the parent must be a confirmed person, the same rule as 2.

### Project / place reads: when a record belongs to a project

| Path | Rule |
|---|---|
| Vision answer (`visionEvents`) | linked to the vision, **or** a people/places ref to a record the vision links, **or** the vision's name in title, text, tags or refs |
| Digest "Coming up" (`projectIds`) | a `role: "project"` ref in `people` shared with another record (places refs are not read), plus the trip date window |
| Timeline answer (`timelineSubjects`) | the asked name is a word in the title (the meaning too for trip questions). No refs |
| Missing links | the name appears in the text and there is no ref, relationship or vision pair |
| Property list (`holdings`) | text patterns (plot numbers, `<kind> in <Place>`), with no refs |
| Commands (`searchEvents`) | word match on fields |

### Where they disagree today

- **Linked but not named in the title:** the vision answer and the digest group include the record; the timeline
  answer leaves it out.
- **Named but not linked:** the vision answer includes it, the digest group leaves it out, and missing links
  offers to link it.
- **Trip or work kind:** the digest decides per record from its own title; the timeline decides per group, from
  the question's topic or any title in the group. The same group can be "work" in one and "trip" in the other.
- **Land:** a record that says `ardhi` counts as land spending in a vision answer but is not a holding.
- **Dates:** the digest and focus use status and dates only. The vision answer sorts by status and dates. The
  timeline counts from the next recorded date. These agree on dates; they differ in which records they look at
  (above).

## 4) Consolidation target

### Core policy

- **Model does understanding.**
- **Code does operations.**
- **Word lists survive only as safety checks and fallback guards**, not as the primary understanding.

### One understanding step for all inputs

A single normalised understanding layer for statements, questions, email, documents and files, and journal or
reflection entries.

Output contract:
- intent;
- entities (person / project / place / …), resolved against the user's records;
- operation request (`lookup`, `count`, `sum`, `date`, `path`, `timeline`, `review`, `missing`);
- confidence;
- citation requirement;
- write-proposal metadata, when applicable.

### One operation / answer path

Operations over an entity and its records, with one membership rule (section 3):

- `resolve_subjects`
- `query_neighbors`
- `aggregate(count|sum|min|max)`
- `date_math(days_until, window)`
- `path_between`
- `cite_records`

`commandInterpreter.queryFlags` (list / count / sum) and the `missing` checklists are existing seeds of this.

## 5) Discovery mode: background proposal job with evidence

1. A background worker scans new and updated records.
2. It generates **proposed connections or facts** with source evidence.
3. It presents review actions: confirm, dismiss, defer.
4. Status changes are stored explicitly; rejected proposals are kept with their reason.

This keeps "model proposes, user confirms" while the graph keeps growing. The missing-links card is the first
form of this.

## 6) Data shape (Stage 0.5) from claims-store model

### Unified shape

Introduce one canonical model:

- **Entity**
- **Relation** (typed edge)
- **Fact / Claim** (typed statement with evidence and status)

Each fact or relation carries:

- source refs;
- evidence text or snippets;
- status (`proposed|confirmed|rejected|superseded`);
- provenance metadata.

### Migration mapping

- Existing **events** → primary evidence sources that mint claims and facts.
- Existing **person records / entities** → canonical entities.
- Existing **relationships** → typed relations, keeping status and provenance.
- Existing **vision links** (`connectedEntities`, `connectedEvents`) → typed relations or claims with role labels.
- Existing **event refs** (`people`, `places`, `role: "project"`) → typed relations. This is the link that the
  read paths in section 3 interpret differently.

This stage is schema and shape alignment only; behaviour stays unchanged.

## 7) Effort and staged plan (prod-safe)

Estimated effort: **43-53 working days, about 9-11 weeks**, with feature flags (was 4-5 weeks, set before the
counts in section 1). Each stage is sized from those counts at a stated rate; the rates are assumptions, not
measurements. Change a rate and the total follows. One item per commit with the family golden before each is part
of every rate.

| Stage | Work counted (section 1) | Rate assumed | Days |
|---|---|---|---|
| 0 Baseline | 72 handlers, one regression case each; some already covered by the 27 golden cases | 12-15 cases a day, plus 1 day observability | 5-6 |
| 0.5 Data shape | 5 sources to migrate (events, person records, relationships, vision links, event refs), compatibility layer, the 4 read paths that disagree on project membership | 1 day a source, 1-2 days the layer, 0.5 day a read path | 6-8 |
| 1 Understanding | 44 decision points to shadow: 19 question routes, 21 message gates, 4 rewriters | build 2-3 days, then 7-8 points compared a day | 8-10 |
| 2 Operations | 6 operations to build; 28 answers to move onto them: 21 code answers, 7 classifiers | 0.5 day an operation, 4-5 answers a day | 9-11 |
| 3 Discovery | proposal job and review queue (not driven by the counts) | as before | 5-6 |
| 4 Cutover | 267 specific word regexes in 23 files (146 of them kinship and relation vocabulary in 2 files); 7 name matchers into 1; 6 duplicated vocabularies | 35-45 regexes a day with golden, 2-3 days matchers, 1 day vocabularies | 10-12 |
| **Total** | | | **43-53** |

The biggest changes from the old estimate: Stage 0 (72 handlers to freeze, not 2-3 days of work) and Stage 4
(267 specific regexes to retire one golden-checked commit at a time, not 4-5 days).

### Stage 0 — Baseline guardrails (5-6 days)

- Freeze current behaviour with regression tests.
- Add observability (answer path + citation coverage).
- No prod behaviour change.

### Stage 0.5 — Data shape alignment (6-8 days)

- Introduce the canonical entity / relation / fact model.
- Build migration adapters from events, person records, relationships, vision links and event refs.
- Keep existing APIs stable through a compatibility layer.

### Stage 1 — Unified understanding (8-10 days)

- Build normalised understanding for all inputs.
- **Shadow-run on dev or a capped sample only** (not every prod save).
- Compare with current routing outputs.

### Stage 2 — Unified operations (9-11 days)

- Implement the operation toolkit (count / sum / date / path / cite / missing) with one membership rule.
- Map the 19 question routes and 21 code answers onto it gradually.
- Keep word lists as safety and fallback only.

### Stage 3 — Discovery proposals (5-6 days)

- Add the background proposal pipeline and review-queue integration.
- Enforce explicit evidence and status transitions.

### Stage 4 — Cutover and simplification (10-12 days)

- Remove duplicated vocabularies and the 7 name matchers in favour of one.
- Retire redundant relation-specific direct-answer branches.
- Keep a rollback flag for one release cycle.

### Separate agent for synthetic test life

A separate agent should generate and maintain synthetic multi-domain fixtures: business, vehicle, loan,
community role.

## 8) Pass criteria (all stages)

- **Family golden passes at every stage**.
- **Prod golden passes at every stage**.
- One understanding payload shape for chat, email, documents and journal.
- >=95% of factual answers from unified operations, with citations.
- No silent sensitive auto-link writes; proposal status required.
- Timeline, vision and digest date math and citations are consistent.
- Legacy phrase logic reduced to a safety and fallback layer.

Measured against this audit:

- The specific word regexes fall from 267 toward the safety and format layers only.
- The 19 question routes become one.
- The project-membership table in section 3 has one row.

## 9) Directional decision

- Splitting `peopleGrounding` into per-relation modules would increase specialisation and divergence. It already
  holds 87 word regexes and 25 word lists.
- The direction stays: one understanding step plus one code-operation answer path.
