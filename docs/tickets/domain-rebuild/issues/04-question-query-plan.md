# 04: Question → query plan (lookup) and templated answer

**What to build:** For lookup-style questions, understand emits a query plan (subjects + operations). Operations run the plan in pure code and fill code templates with results and cite_sources. Eval scores right subjects and right operations (English and Swahili), mean of three runs; wrong person binding fails the suite. No model calls on the answer path.

**Blocked by:** 02

**Status:** draft — pending January review

- [ ] Model output on the ask path is a query plan only
- [ ] Answer wording is templated from operation results + source citations
- [ ] Eval covers English and Swahili plans; mean of 3 runs; zero wrong-person
- [ ] Exact TDD for operations given a fixed plan and confirmed graph
