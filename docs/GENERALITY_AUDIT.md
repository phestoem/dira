# Generality Audit

Scope: personal-intelligence additions and follow-up fixes in the current codebase.

## 1) Question-specific handlers, phrase lists, and regex additions

The table below lists high-specificity logic currently in the personal scope path and whether each item is general or specific.

| Location | Item | Type | General vs specific | Notes |
|---|---|---|---|---|
| `api/src/services/graph/peopleGrounding.js` | `isPeopleQuestion()` family-tree and kinship phrase checks (`who is`, `my wife's`, `how many kids`, birthdays, relatives) | keyword/regex gate | Specific | Hardcoded to people/family intents and English/Swahili phrase set. |
| `api/src/services/graph/peopleGrounding.js` | `usesRecordedAnswer()` (`wife/husband/spouse`, `father/mother`, `siblings`, `kids/children`) | keyword/regex gate | Specific | Domain-specific override that bypasses model in narrow cases. |
| `api/src/services/graph/peopleGrounding.js` | `resolvePeopleFollowUp()` / `contextualQuestion()` (`their names`, `and his family`) | follow-up rewrite regex | Specific | Strongly tied to family semantics and pronoun patterns. |
| `api/src/services/graph/peopleGrounding.js` | `collectLists()` (`my children/sisters/brothers are ...`) and `marriageDateIn()` | extraction regex | Specific | Valuable extraction behavior, but encoded as relationship-specific string patterns. |
| `api/src/services/graph/familyStatement.js` | `isRelationshipStatement()` plus role regex (`my wife is`, `my father`, `mke wangu`, `baba yangu`) | intent regex | Specific | Family-biased parser with clause-based role interpretation. |
| `api/src/services/graph/familyStatement.js` | `matchRole()` + kinship clause splitting | parser helper | Mixed | Parsing approach is reusable, role catalog is specific. |
| `api/src/services/intentRouter.js` | `QUESTION_WORD`, `CORRECTION_WORD`, `FOLLOW_UP_REFERENCE` | classification regex | Mixed | General correction/question boundary with some family-specific follow-up references. |
| `api/src/services/intentRouter.js` | `aboutFrom()` keyword extraction from prior answer | summarization regex | Specific | Current terms are tuned to family and life-fact phrasing. |
| `api/src/services/graph/graphQuality.js` | `KINSHIP_WORD` check for unsupported family edges | evidence safety regex | Specific | Family safety gate; robust for kinship, not generic to other domains. |
| `web/app/home/page.tsx` | `looksLikeCorrection()` + `rejectsCorrection()` mirror | client-side regex gate | Mixed | Necessary UX fallback; duplicates API logic and can drift. |
| `web/app/home/page.tsx` | `isNoiseHistory()` (`Taking a moment`, `Request failed`) | response filtering regex | General | Good general concern, but currently phrase-coupled. |

## 2) General vs specific verdict

- **General patterns worth preserving**
  - Distinguishing correction vs follow-up question as a first-class classifier concern.
  - Filtering non-semantic assistant noise from conversation context.
  - Carrying prior answer as explicit context in follow-up interpretation.
  - Safety gates that validate extracted links against source evidence.

- **Overly specific patterns to consolidate**
  - Family relation phrase catalogs duplicated across router, parser, grounding, and UI.
  - Relation-by-relation direct answer branching in `peopleGrounding`.
  - Repeated English/Swahili phrase matching embedded in multiple call sites.

## 3) Project/person/place read paths and disagreement points

Current read paths:

1. `lifeAdvisor.chat()` -> `isPeopleQuestion` / `usesRecordedAnswer` / `answerPeopleQuestion` -> model fallback.
2. `routes/home.runGraphQuery()` -> `answerPeopleQuestion` directly for people questions.
3. `intentRouter.routeIntent()` -> `isPeopleQuestion` and `isRelationshipStatement` gating before final intent.
4. `graphQuery` endpoints (`getFamilyTree` and neighbors) used by specific answer helpers.
5. Event text reconstruction (`peopleGrounding.recordedFromEvents`, `rebuild.eventText`) for grounding and extraction.

Disagreement today:

- **Question detection drift**: web `looksLikeCorrection`/`rejectsCorrection` mirrors API rules but not from one source; drift risk is structural.
- **Answer path split**: home route and advisor route each run people-specific logic with different surrounding context and fallback behavior.
- **Evidence assembly divergence**: extraction quality now includes `message + sourceText`, but other consumers still rely on shorter local snippets.
- **Project/person/place semantics**: people-focused handlers are richer than project/place handlers, creating inconsistent confidence and answer style.

## 4) Consolidation target (explicit)

Target architecture direction:

1. **One understanding step**
   - Convert user input and prior context into one normalized understanding object:
     - intent,
     - subject entities,
     - operation type (lookup, count, sum, date, path),
     - confidence,
     - citation requirements.
   - API owns this understanding step; UI should not mirror phrase logic.

2. **One answer path**
   - Route all factual answers through one entity-neighborhood query path.
   - Domain-specific answers become parameterized operations over the same graph+record substrate:
     - counts,
     - sums,
     - dates,
     - path/relationship traversal,
     - record citations.

3. **Tooling over phrases**
   - Replace relation-specific phrase branches with generic operations:
     - `resolve_subjects()`,
     - `query_neighbors()`,
     - `aggregate(kind=count|sum|min|max)`,
     - `extract_dates()`,
     - `trace_records()`.
   - Keep domain lexicons as data dictionaries, not inline code regex clusters.

4. **Citation-first response contract**
   - Every factual answer should carry record references from the same retrieval path.
   - "Not recorded" should only be emitted after query/citation path confirms no supporting records.

## 5) Reuse from parked claims-store branch

Reusable ideas to bring forward:

- Claims as normalized, typed assertions decoupled from rendering.
- Explicit status progression: proposed -> confirmed/rejected.
- Shared claim query surface for counting, grouping, and citation retrieval.
- Separation of extraction/proposal from confirmation/application.

How this helps current code:

- Replaces relation-specific answer helpers with claim queries.
- Supports multi-domain extension (projects, vehicles, loans, roles) without new phrase trees.
- Aligns with existing "model proposes / human confirms" and records-first ADR direction.

## 6) Synthetic test life across non-family domains

A reusable synthetic corpus should include:

- **Business**: company roles, co-founders, clients, contracts, invoices, runway events.
- **Vehicle**: ownership, registration renewals, maintenance intervals, mileage events, insurance changes.
- **Loan**: principal, lender, repayment schedule, missed/paid installments, refinance events.
- **Community role**: committee membership, terms, responsibilities, recurring meetings, decisions.

Evaluation goals:

- Same understanding step and answer path should handle all domains.
- Same operations (count/sum/date/path/citation) should answer representative questions.
- Minimal or zero new hardcoded phrase handlers per domain.
- Confirmation flow remains consistent across domains.

## 7) Directional decision

- Splitting `peopleGrounding` into relation-specific modules moves toward greater specialization.
- The required direction is the opposite: converge to one understanding layer + one answer/query substrate with domain dictionaries and reusable operations.

# Generality Audit

Scope: personal-intelligence additions and follow-up fixes in the current codebase.

## 1) Question-specific handlers, phrase lists, and regex additions

The table below lists high-specificity logic currently in the personal scope path and whether each item is general or specific.

| Location | Item | Type | General vs specific | Notes |
|---|---|---|---|---|
| `api/src/services/graph/peopleGrounding.js` | `isPeopleQuestion()` family-tree and kinship phrase checks (`who is`, `my wife's`, `how many kids`, birthdays, relatives) | keyword/regex gate | Specific | Hardcoded to people/family intents and English/Swahili phrase set. |
| `api/src/services/graph/peopleGrounding.js` | `usesRecordedAnswer()` (`wife/husband/spouse`, `father/mother`, `siblings`, `kids/children`) | keyword/regex gate | Specific | Domain-specific override that bypasses model in narrow cases. |
| `api/src/services/graph/peopleGrounding.js` | `resolvePeopleFollowUp()` / `contextualQuestion()` (`their names`, `and his family`) | follow-up rewrite regex | Specific | Strongly tied to family semantics and pronoun patterns. |
| `api/src/services/graph/peopleGrounding.js` | `collectLists()` (`my children/sisters/brothers are ...`) and `marriageDateIn()` | extraction regex | Specific | Valuable extraction behavior, but encoded as relationship-specific string patterns. |
| `api/src/services/graph/familyStatement.js` | `isRelationshipStatement()` plus role regex (`my wife is`, `my father`, `mke wangu`, `baba yangu`) | intent regex | Specific | Family-biased parser with clause-based role interpretation. |
| `api/src/services/graph/familyStatement.js` | `matchRole()` + kinship clause splitting | parser helper | Mixed | Parsing approach is reusable, role catalog is specific. |
| `api/src/services/intentRouter.js` | `QUESTION_WORD`, `CORRECTION_WORD`, `FOLLOW_UP_REFERENCE` | classification regex | Mixed | General correction/question boundary with some family-specific follow-up references. |
| `api/src/services/intentRouter.js` | `aboutFrom()` keyword extraction from prior answer | summarization regex | Specific | Current terms are tuned to family and life-fact phrasing. |
| `api/src/services/graph/graphQuality.js` | `KINSHIP_WORD` check for unsupported family edges | evidence safety regex | Specific | Family safety gate; robust for kinship, not generic to other domains. |
| `web/app/home/page.tsx` | `looksLikeCorrection()` + `rejectsCorrection()` mirror | client-side regex gate | Mixed | Necessary UX fallback; duplicates API logic and can drift. |
| `web/app/home/page.tsx` | `isNoiseHistory()` (`Taking a moment`, `Request failed`) | response filtering regex | General | Good general concern, but currently phrase-coupled. |

## 2) General vs specific verdict

- **General patterns worth preserving**
  - Distinguishing correction vs follow-up question as a first-class classifier concern.
  - Filtering non-semantic assistant noise from conversation context.
  - Carrying prior answer as explicit context in follow-up interpretation.
  - Safety gates that validate extracted links against source evidence.

- **Overly specific patterns to consolidate**
  - Family relation phrase catalogs duplicated across router, parser, grounding, and UI.
  - Relation-by-relation direct answer branching in `peopleGrounding`.
  - Repeated English/Swahili phrase matching embedded in multiple call sites.

## 3) Project/person/place read paths and disagreement points

Current read paths:

1. `lifeAdvisor.chat()` -> `isPeopleQuestion` / `usesRecordedAnswer` / `answerPeopleQuestion` -> model fallback.
2. `routes/home.runGraphQuery()` -> `answerPeopleQuestion` directly for people questions.
3. `intentRouter.routeIntent()` -> `isPeopleQuestion` and `isRelationshipStatement` gating before final intent.
4. `graphQuery` endpoints (`getFamilyTree` and neighbors) used by specific answer helpers.
5. Event text reconstruction (`peopleGrounding.recordedFromEvents`, `rebuild.eventText`) for grounding and extraction.

Disagreement today:

- **Question detection drift**: web `looksLikeCorrection`/`rejectsCorrection` mirrors API rules but not from one source; drift risk is structural.
- **Answer path split**: home route and advisor route each run people-specific logic with different surrounding context and fallback behavior.
- **Evidence assembly divergence**: extraction quality now includes `message + sourceText`, but other consumers still rely on shorter local snippets.
- **Project/person/place semantics**: people-focused handlers are richer than project/place handlers, creating inconsistent confidence and answer style.

## 4) Consolidation target (explicit)

Target architecture direction:

1. **One understanding step**
   - Convert user input and prior context into one normalized understanding object:
     - intent,
     - subject entities,
     - operation type (lookup, count, sum, date, path),
     - confidence,
     - citation requirements.
   - API owns this understanding step; UI should not mirror phrase logic.

2. **One answer path**
   - Route all factual answers through one entity-neighborhood query path.
   - Domain-specific answers become parameterized operations over the same graph+record substrate:
     - counts,
     - sums,
     - dates,
     - path/relationship traversal,
     - record citations.

3. **Tooling over phrases**
   - Replace relation-specific phrase branches with generic operations:
     - `resolve_subjects()`,
     - `query_neighbors()`,
     - `aggregate(kind=count|sum|min|max)`,
     - `extract_dates()`,
     - `trace_records()`.
   - Keep domain lexicons as data dictionaries, not inline code regex clusters.

4. **Citation-first response contract**
   - Every factual answer should carry record references from the same retrieval path.
   - "Not recorded" should only be emitted after query/citation path confirms no supporting records.

## 5) Reuse from parked claims-store branch

Reusable ideas to bring forward:

- Claims as normalized, typed assertions decoupled from rendering.
- Explicit status progression: proposed -> confirmed/rejected.
- Shared claim query surface for counting, grouping, and citation retrieval.
- Separation of extraction/proposal from confirmation/application.

How this helps current code:

- Replaces relation-specific answer helpers with claim queries.
- Supports multi-domain extension (projects, vehicles, loans, roles) without new phrase trees.
- Aligns with existing "model proposes / human confirms" and records-first ADR direction.

## 6) Synthetic test life across non-family domains

A reusable synthetic corpus should include:

- **Business**: company roles, co-founders, clients, contracts, invoices, runway events.
- **Vehicle**: ownership, registration renewals, maintenance intervals, mileage events, insurance changes.
- **Loan**: principal, lender, repayment schedule, missed/paid installments, refinance events.
- **Community role**: committee membership, terms, responsibilities, recurring meetings, decisions.

Evaluation goals:

- Same understanding step and answer path should handle all domains.
- Same operations (count/sum/date/path/citation) should answer representative questions.
- Minimal or zero new hardcoded phrase handlers per domain.
- Confirmation flow remains consistent across domains.

## 7) Directional decision

- Splitting `peopleGrounding` into relation-specific modules moves toward greater specialization.
- The required direction is the opposite: converge to one understanding layer + one answer/query substrate with domain dictionaries and reusable operations.

