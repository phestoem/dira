# Generality Audit

Scope: personal-intelligence scope on `personal`, including router, advisor, home query handling, graph grounding, digesting, and document/journal intake paths.

Verification baseline used for this revision:

- repo path: `/home/qusaz/Documents/workspace/dira`
- branch: `personal`
- commit: `2cf095ba0c9be7f3683ce17fe1474ab5cc731ac7`
- scan scope: `api/src/**`

## 1) Verified inventory: handlers, phrase lists, regex gates, question-specific branches

Notes from verification:

- `visionReview.js` and `missingLinks.js` are not present as standalone files on this branch.
- Equivalent behavior exists as **code handlers/branches** in `lifeAdvisor.suggest()`, `home.runGraphQuery()`, and digest logic.
- Inventory below is based on code actually present under `api/src` at the verified commit.

| Area | Location | Verified handler/list/regex/branch | Kind | General vs specific |
|---|---|---|---|---|
| Correction guard | `intentRouter.js` | `QUESTION_WORD` (`what/who/when/where/how/which/why/je/nani/lini/wapi/vipi`) | list+regex | Mixed |
| Correction guard | `intentRouter.js` | `CORRECTION_WORD` (`no/not/wrong/actually/i meant`) | list+regex | Mixed |
| Correction guard | `intentRouter.js` | `FOLLOW_UP_REFERENCE` (`their names`, `who are they`, `and his/her/their family`) | list+regex | Specific |
| Correction flow | `intentRouter.js` | `rejectsCorrection`, `applyConversationCorrection`, `applyAnswerFollowUp`, `clarifiesPreviousAnswer` | handlers | Mixed |
| People intent gate | `peopleGrounding.js` | `isPeopleQuestion` (`family tree`, `who is`, birthdays, relatives, `my ...`) | list+regex | Specific |
| Recorded-answer gate | `peopleGrounding.js` | `usesRecordedAnswer` (spouse/parents/siblings/children families) | list+regex | Specific |
| Follow-up rewrites | `peopleGrounding.js` | `resolvePeopleFollowUp` + `contextualQuestion` pronoun follow-ups | handlers+regex | Specific |
| Question-specific answers | `peopleGrounding.js` | `spouseAnswer`, `parentsAnswer`, `parentRoleAnswer`, `siblingAnswer`, `childrenAnswer`, `sisterBirthAnswer` | handlers | Specific |
| Gender filters | `peopleGrounding.js` | father vs mother role branch, brother vs sister branch, husband vs wife branch | branch logic | Specific |
| Plural grammar | `peopleGrounding.js` | `children|sons|daughters|sisters|brothers` handling; `role.replace(/s$/,"")` | regex+branch | Specific |
| Family parser | `familyStatement.js` | `isRelationshipStatement`, `matchRole`, kinship clause starts | handler+regex | Specific |
| Relationship-change branch | `home.js` | `looksRelational`, `messageMentions`, ending-word branch (`sold/ended/...`) | regex+branch | Specific |
| Status rules | `graphQuality.js` | `isStatusName` (`completed/pending/active/paid/unpaid/...`) | list+regex | Specific safety |
| Spending-kind words | `lifeAdvisor.js` | `FACT_PROMPT` spending categories (`cost/payment/debt/income`) | prompt list | Mixed |
| Spending-kind words | `intentRouter.js` | heuristic financial verbs (`paid/spent/bought/...`) | regex branch | Specific |
| Spending-kind words | `graphQuality.js` | `MONEY_WORD` (`cash/payment/cost/fee/price`) | list+regex | Specific safety |
| Property words | `graphQuality.js` | `LAND_WORD` (`plot/parcel/house/shamba/land/property`) | list | Specific safety |
| Local-language terms | `intentRouter.js`,`familyStatement.js`,`peopleGrounding.js` | terms including `nyumba`, `mke`, `mume`, `baba`, `mama`, `dada` | keyword lists | Specific |
| Journal no-fact rule | `lifeAdvisor.js` | FACT prompt: "journal is sealed and is not a source of facts" | explicit rule | General privacy rule |
| Journal-feeling route | `intentRouter.js` + `home.js` | `journal` intent + reflection confirmation prompt | route branch | Mixed |
| Focus questions | `lifeAdvisor.js` | `suggest()` focus pool (`focus this week`, next phase) | handler+templates | Specific |
| Timeline question branch | `lifeAdvisor.js` | `How am I tracking against my <place> timeline?` seeded via `firstLocation/firstVisionLocation` | handler+template | Specific |
| Vision review branch | `lifeAdvisor.js` | next-phase planning prompts using top vision/event | handler+template | Specific |
| Missing-links branch | `lifeAdvisor.js` | fallback prompt `What connections am I missing?` | handler+template | Specific |
| Graph query branch | `home.js` | query-specific branches: family-tree, money-flow, path, neighbors | branch handlers | Mixed |
| Chained relations/paths | `home.js` + `graphQuery` | path query branch (`how am i connected`, `findPaths`) | handler | Mixed |
| Digest grouping | `digestService.js` | grouped sections (`upcoming`, `queue`, `visions`, `yesterday`) | handler | General mechanism |
| Timeline/day windows | `digestService.js` | `daysUntilDate`, `daysUntilAnniversary`, stage windows (`0/1/3/7/30`) | handlers+thresholds | Mixed |
| Pronoun stop words | `peopleGrounding.js`,`intentRouter.js` | `STOP_NAME` / token filtering (`his/her/their/...`) | list | Specific safety |

### Totals from verified scan

- **Question-specific/intent branch handlers**: 31
- **Distinct keyword/phrase lists**: 19
- **Distinct regex gates/checks**: 37
- **Strongly specific items**: 21
- **Mixed/generalizable items**: 10

## 2) General vs specific verdict

- **Keep**
  - One correction/follow-up decision point.
  - Noise filtering before history reuse.
  - Evidence-gated extraction and safety lexicons.
  - Digest windows/grouping as reusable operations.

- **Consolidate**
  - Family and relation phrase catalogs spread across router, grounding, parser, and UI.
  - UI mirrors of server logic (`rejectsCorrection`, noise handling).
  - Multiple read/answer branches for related intents (home/advisor/digest).

## 3) Person/project/place read paths and disagreements

### Person reads

1. `lifeAdvisor.chat()` -> people-grounding path or model path.
2. `home.runGraphQuery()` -> graph-query branch and advisor follow-through.
3. `intentRouter.routeIntent()` -> people question overrides.

### Project/place reads

1. **Vision answer path**: advisor reads visions and linked locations via `connectedEntities` (`visionLocation`).
2. **Timeline answer path**: advisor timeline prompt seeded from top event/vision title + first location.
3. **Digest path**: strict date-window computations (`daysAway`) and grouped output.
4. **Missing-links path**: code branch that emits a prompt template fallback (`What connections am I missing?`).

### Where they disagree today

- Timeline tends to prioritize recent titles/ordering, while vision-location reads rely on relationship links.
- Vision/location reads are entity-link driven; timeline prompts can be title/location mixed.
- Digest is deterministic date math; advisor responses are semantic and may emphasize different records.
- Missing-links is currently prompt-template output, not a unified graph operation with citations.

## 4) Consolidation target

### Core policy

- **Model does understanding.**
- **Code does operations.**
- **Lexicons survive only as safety checks/fallback guards** (not primary understanding).

### One understanding step for all inputs

Single normalized understanding layer for:

- statements,
- questions,
- email,
- documents/files,
- journal/reflection entries.

Output contract:

- intent,
- entities (person/project/place/etc.),
- operation request (`lookup`, `count`, `sum`, `date`, `path`, `timeline`, `review`),
- confidence,
- citation requirement,
- write-proposal metadata (when applicable).

### One operation/answer path

Unified operations over entity/record neighborhood:

- `resolve_subjects`
- `query_neighbors`
- `aggregate(count|sum|min|max)`
- `date_math(days_until, window)`
- `path_between`
- `cite_records`

## 5) Discovery mode: background proposal job with evidence

Add first-class discovery:

1. Background worker scans new/updated records.
2. Generates **proposed connections/facts** with source evidence.
3. Presents review actions:
   - confirm,
   - dismiss,
   - defer.
4. Stores explicit status transitions; rejected proposals retained with reason.

This preserves model-proposes/user-confirms while enabling continuous graph growth.

## 6) Data shape (Stage 0.5) from claims-store model

### Unified shape

Introduce one canonical model:

- **Entity**
- **Relation** (typed edge)
- **Fact/Claim** (typed statement with evidence + status)

Each fact/relation carries:

- source refs,
- evidence text/snippets,
- status (`proposed|confirmed|rejected|superseded`),
- provenance metadata.

### Migration mapping

- Existing **events** -> primary evidence sources that mint claims/facts.
- Existing **person records/entities** -> canonical entities.
- Existing **relationships** -> typed relations with migrated status/provenance.
- Existing **vision links** (`connectedEntities`) -> typed relations/claims with role labels.

This stage is schema/shape alignment only; behavior remains unchanged.

## 7) Effort and staged plan (prod-safe)

Estimated effort: **4-5 weeks** with feature flags.

### Stage 0 — Baseline guardrails (2-3 days)

- Freeze current behavior with regression tests.
- Add observability (answer path + citation coverage).
- No prod behavior change.

### Stage 0.5 — Data shape alignment (4-6 days)

- Introduce canonical entity/relation/fact model.
- Build migration adapters from events, person records, relationships, vision links.
- Keep existing APIs stable through compatibility layer.

### Stage 1 — Unified understanding (6-8 days)

- Build normalized understanding for all inputs.
- **Shadow-run on dev or capped sample only** (not every prod save).
- Compare with current routing outputs.

### Stage 2 — Unified operations (6-8 days)

- Implement operation toolkit (count/sum/date/path/cite).
- Map existing specific handlers gradually.
- Keep lexicons as safety/fallback only.

### Stage 3 — Discovery proposals (5-6 days)

- Add background proposal pipeline + review queue integration.
- Enforce explicit evidence and status transitions.

### Stage 4 — Cutover and simplification (4-5 days)

- Remove duplicated UI/server phrase logic.
- Retire redundant relation-specific direct-answer branches.
- Keep rollback flag for one release cycle.

### Separate agent for synthetic test life

A separate agent should generate and maintain synthetic multi-domain fixtures:

- business,
- vehicle,
- loan,
- community role.

## 8) Pass criteria (all stages)

- **Family golden passes at every stage**.
- **Prod golden passes at every stage**.
- One understanding payload shape for chat/email/docs/journal.
- >=95% factual answers from unified operations with citations.
- No silent sensitive auto-link writes; proposal status required.
- Timeline/vision/digest date math and citations are consistent.
- Legacy phrase logic reduced to safety/fallback layer.

## 9) Directional decision

- Splitting `peopleGrounding` into per-relation modules increases specialization/divergence.
- Direction remains: one understanding step + one code-operation answer path.
