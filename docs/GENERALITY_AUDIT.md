# Generality Audit

Scope: personal-intelligence scope on `personal`, including router, advisor, home query handling, graph grounding, digesting, and document/journal intake paths.

## 1) Full inventory of handlers, phrase lists, and regex gates (with totals)

Inventory includes every currently present question/intent handler, phrase list, and regex gate added in the personal scope flow, including timeline, vision review/missing links prompts, spending-kind language, properties, compound follow-ups, pronoun follow-ups, gendered relation filters, journal-feeling routing, digest grouping, and focus questions.

| Area | Location | Handler / list / regex | Type | General vs specific |
|---|---|---|---|---|
| Correction guard | `api/src/services/intentRouter.js` | `QUESTION_WORD` list (`what/who/when/.../vipi`) | phrase list + regex | Mixed |
| Correction guard | `api/src/services/intentRouter.js` | `CORRECTION_WORD` list (`no/not/wrong/actually/i meant`) | phrase list + regex | Mixed |
| Correction guard | `api/src/services/intentRouter.js` | `FOLLOW_UP_REFERENCE` (`their names`, `and his/her/their family`) | phrase list + regex | Specific |
| Correction guard | `web/app/home/page.tsx` | `looksLikeCorrection` + `rejectsCorrection` mirror | handler + regex | Mixed (duplication risk) |
| Conversation cleanup | `api/src/services/intentRouter.js` | `isNoiseReply` (`Taking a moment`, `Request failed`, busy message) | phrase list + regex | General |
| Conversation cleanup | `web/app/home/page.tsx` | `isNoiseHistory` mirror | phrase list + regex | General (duplication risk) |
| Pronoun follow-up | `api/src/services/graph/peopleGrounding.js` | `resolvePeopleFollowUp` (`their names`, `and his family`) | handler + regex | Specific |
| Pronoun follow-up | `api/src/services/graph/peopleGrounding.js` | `contextualQuestion` appends prior answer context | handler | General mechanism, specific triggers |
| People question gate | `api/src/services/graph/peopleGrounding.js` | `isPeopleQuestion` family/kinship phrases | phrase list + regex | Specific |
| Recorded-answer override | `api/src/services/graph/peopleGrounding.js` | `usesRecordedAnswer` spouse/parents/siblings/children | phrase list + regex | Specific |
| Relation answer handlers | `api/src/services/graph/peopleGrounding.js` | `spouseAnswer`, `parentsAnswer`, `parentRoleAnswer`, `siblingAnswer`, `childrenAnswer`, `sisterBirthAnswer` | handlers | Specific |
| Gender filters | `api/src/services/graph/peopleGrounding.js` | `want = brother ? "brother" : "sister"`; father vs mother role handlers | handler logic | Specific |
| Family parser | `api/src/services/graph/familyStatement.js` | `isRelationshipStatement` + role regex (`my wife`, `my father`, `mke wangu`, `baba yangu`) | handler + regex | Specific |
| Family extraction | `api/src/services/graph/peopleGrounding.js` | `collectLists` (`my children/sisters/brothers are ...`) | handler + regex | Specific |
| Property/place extraction context | `api/src/services/graph/relationshipExtractor.js` | allowed subject/object types include `place`, `property`, `project`, `vehicle`, `asset` | phrase/ontology list | Mixed |
| Spending-kind words | `api/src/services/lifeAdvisor.js` | `FACT_PROMPT` significant fact classes (`financial`, cost/payment/debt/income) | prompt phrase list | Mixed |
| Spending-kind words | `api/src/services/lifeAdvisor.js` | `FORMAT_RULES` amount/currency formatting constraints | phrase rules | General presentation |
| Property words | `api/src/services/graph/graphQuality.js` | `LAND_WORD` (`plot`, `parcel`, `house`, `shamba`, `land`, `property`) | phrase list | Specific safety heuristic |
| Kinship safety | `api/src/services/graph/graphQuality.js` | `KINSHIP_WORD` family-evidence requirement | phrase list + regex | Specific safety heuristic |
| Compound question handling | `api/src/services/intentRouter.js` | `applyAnswerFollowUp` + `clarifiesPreviousAnswer` | handler + regex | Mixed |
| Journal-feeling rule | `api/src/services/intentRouter.js` | `journal` intent guidance (`reflecting`, `how they feel`) in routing prompt + heuristics | prompt + handler | Mixed |
| Journal-feeling rule | `api/src/routes/home.js` | "This reads like a reflection. Save it to your journal?" | UX rule | Specific workflow |
| Focus questions | `api/src/services/lifeAdvisor.js` | `suggest()` pool includes focus prompts | handler + phrase list | Specific |
| Timeline prompts | `api/src/services/lifeAdvisor.js` | `How am I tracking against my <place> timeline?` | phrase template | Specific |
| Vision review prompts | `api/src/services/lifeAdvisor.js` | `Help me plan the next phase...`; secondary vision connection prompt | phrase template | Specific |
| Missing links prompt | `api/src/services/lifeAdvisor.js` | `What connections am I missing?` | phrase template | Specific |
| Digest grouping | `api/src/services/digestService.js` | `digestSections()` grouped buckets: `upcoming`, `queue`, `visions`, `yesterday` | handler | General mechanism, specific buckets |
| Timeline/day-distance | `api/src/services/digestService.js` | `daysAway`, `daysUntilAnniversary`, `daysUntilDate`, stage windows (`0`,`1`,`3`,`7`,`30`) | handlers + numeric thresholds | Mixed |
| Project/place disambiguation | `api/src/services/lifeAdvisor.js` | prompt rule: semantic matching (`Mbeya project` should match Mbeya events even without "project") | prompt phrase rule | Mixed |

### Totals (current scan)

- **Named handlers**: 24
- **Distinct phrase/keyword lists**: 16
- **Distinct regex gates/checks**: 31
- **Strongly domain-specific items**: 18
- **Mixed/generalizable items**: 13

## 2) General vs specific verdict

- **Keep**
  - One correction/follow-up decision point.
  - Noise filtering before context reuse.
  - Evidence-gated extraction before proposing links.
  - Digest grouping and stage windows as reusable operation patterns.

- **Consolidate**
  - Family and relation phrase catalogs spread across router, grounding, and UI.
  - UI mirrors of server logic (`rejectsCorrection`, noise text), which create drift.
  - Parallel answer behavior in home vs advisor flows.

## 3) Read paths for person/project/place and disagreement points

### Person reads

1. `lifeAdvisor.chat()` -> `answerPeople()` / model path.
2. `routes/home.runGraphQuery()` -> people answer helpers.
3. `intentRouter.routeIntent()` people-question override.

### Project/place reads

1. **Vision answer path**: advisor context from `visions` + `connectedEntities` location links (`visionLocation`).
2. **Timeline answer path**: timeline/focus prompts seeded from latest event titles + first place (`suggest()` + event/vision ordering).
3. **Digest path**: date-window grouping from events and anniversaries (`daysAway` logic), independent of advisor matching.
4. **Missing-links path**: phrased as a suggestion prompt (`What connections am I missing?`) rather than graph-operation output.

### Where they disagree

- **Timeline path favors recent titles + first location**, while **vision path favors explicit linked entities** (`connectedEntities` location refs).
- **Digest computes strict date windows**; advisor answers are semantic/free-form and can emphasize different records.
- **Missing-links is currently prompt-driven language**, not a single graph operation with citation guarantees.
- **Home and advisor can answer the same subject through different gates**, producing style/confidence differences.

## 4) Consolidation target

### Core policy

- **Model does understanding.**
- **Code does operations.**
- **Lexicons remain only as safety checks and fallback guards**, not as the primary meaning engine.

### One understanding step (all inputs)

Create one normalized understanding layer for **all input sources**, not only direct questions:

- statements,
- chat questions,
- email intake,
- document/file intake,
- journal/reflection text.

Output contract:

- intent,
- entities (person/project/place/etc.),
- operation request (`lookup`, `count`, `sum`, `date`, `path`, `timeline`, `review`),
- confidence,
- citation requirement,
- write proposal metadata (if applicable).

### One answer / operation path

Route to one operation substrate over record/entity neighborhood tools:

- `resolve_subjects`
- `query_neighbors`
- `aggregate(count|sum|min|max)`
- `date_math(days_until, window)`
- `path_between`
- `cite_records`

## 5) Discovery mode: background proposals with user confirmation

Add a first-class discovery stream:

1. Background job scans new/updated records.
2. Produces **proposed connections** with explicit evidence snippets and source refs.
3. Presents each proposal in review queue as:
   - confirm,
   - dismiss,
   - defer.
4. Confirmed proposals become active links; dismissed proposals are retained as rejected with reason.

This preserves "model proposes / I confirm" while allowing continuous graph growth without silent writes.

## 6) Reuse from parked claims-store branch

Reusable pieces:

- normalized claim model (typed assertion + source + status),
- status progression (`proposed -> confirmed/rejected`),
- queryable claims for counts/sums/paths/citations,
- separation of proposal generation from acceptance/application.

These directly support the one-understanding/one-operation target.

## 7) Effort and staged plan (prod-safe)

Estimated effort: **3-4 weeks** in staged rollout with feature flags.

### Stage 0 — Baseline and guardrails (2-3 days)

- Freeze current behavior with regression tests for people/timeline/vision/digest.
- Add telemetry for answer path selected and citation coverage.
- No behavior change in prod.

### Stage 1 — Unified understanding layer (5-7 days)

- Build normalized understanding output for all input types.
- Keep existing answer paths behind adapter wrappers.
- Shadow-run in prod logs (no user-visible behavior switch).

### Stage 2 — Unified operation layer (5-7 days)

- Implement operation tools (count/sum/date/path/cite).
- Map existing handlers to operations gradually.
- Keep lexicons only for safety checks and recovery fallbacks.

### Stage 3 — Discovery proposals (4-5 days)

- Add background proposal job + review UX integration.
- Confirm/dismiss flows write explicit status transitions.
- Enforce evidence and citation requirements.

### Stage 4 — Cutover and simplification (3-4 days)

- Remove duplicated UI/server phrase logic.
- Retire relation-specific direct answer branches replaced by operations.
- Keep prod feature flag rollback for one release cycle.

### Separate-agent synthetic test life

A separate agent should generate a synthetic cross-domain life dataset and test suite for:

- business,
- vehicle,
- loan,
- community role.

This dataset should be versioned and reusable in CI.

### Pass criteria

- One understanding payload format used by chat/email/doc/journal ingestion.
- >=95% of factual answers come from unified operation path with citations.
- No silent auto-link writes for sensitive links; proposal status required.
- Timeline, vision, digest answers agree on date math and citation provenance.
- Legacy phrase handlers reduced to safety/fallback layer only.
- Synthetic cross-domain suite passes in CI with stable outputs.

## 8) Directional decision

- Splitting `peopleGrounding` into per-relation modules increases specialization and divergence.
- Direction remains: **one understanding step + one code-operation answer path**, with model-led understanding and code-led computation.
