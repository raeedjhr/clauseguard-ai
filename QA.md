# Local acceptance report

**Scope** — Production assets on a loopback Vite preview under `/clauseguard-ai/`. Windows, Node 26, headless Microsoft Edge. All examples are synthetic. No private contracts, Google credentials or external submissions were used.

## MVP acceptance criteria

| Check | Required evidence | Local outcome |
| --- | --- | --- |
| Build | Zero TypeScript errors, all Vitest tests pass and Vite emits a production bundle | Pass · 29 tests |
| Loading | HTTP 200 for preview, working favicon, JS, CSS and PDF worker under project path. Zero unexpected console errors, page exceptions or request failures | Pass |
| Six samples | Exact expected risk categories in each language, one fair match per sample, no missing copy, correct term and question checks | Pass |
| File input | Real generated three-page PDF, zipped DOCX and UTF-8 TXT produce the same expected clause. PDF links to page 2 and flags missing text on page 3 | Pass |
| Edge cases | Friendly errors for blank, oversized, unsupported, damaged DOCX, no-text PDF, short, unrelated and 150,001-character input. Long paste yields partial results and cancellation returns to input | Pass · the test pauses the browser clock to exercise cancellation deterministically |
| Navigation | Each card tested links to its exact visible quote and clicking a highlight reveals matching details. All three tabs, six terms rows and four checklist choices work | Pass |
| Storage | Reload restores review history and selected status. Rename, individual deletion, Clear Key and Clear All Data work. No key in local storage | Pass |
| Model boundary | No document request on key test or offline selection. Intercepted 400 and 429 handled. Valid mocked response merges findings and drops invented quote | Pass with mocks · no provider integration claim |
| Export | PDF signature and Markdown header present, both over 1,000 bytes. Three sample PDF pages visually checked. All copy actions return text | Pass · clipboard adapter simulated to preserve the system clipboard |
| Layout | At 1440×900 and 390×844, both themes fit viewport, buttons within bounds, sample and finding operable by keyboard | Pass |
| Accessibility | Zero axe-core WCAG 2 A/AA and 2.1 A/AA tagged violations on mobile home and opened finding in both themes | Pass for tested states · no human screen-reader session or certification |
| Public delivery | GitHub repository, Actions execution, Pages HTTP 200 and full live retest | Pending owner approval |

## Detection evidence

The expected labels in `tests/review.test.ts` were assigned by reading the examples during development. They have no independent lawyer review. The 22 pairs below use different wording from the demos. Each language has 11 positive and 11 negative clauses. A false positive means an unexpected non-fair category. A false negative means an expected category is missing. An incorrect substitution can count as both.

| Regression set | Before FP | Before FN | Final FP | Final FN |
| --- | ---: | ---: | ---: | ---: |
| English, 22 clauses | 2 | 1 | 0 | 0 |
| Malay, 22 clauses | 2 | 2 | 0 | 0 |

These are development fixtures reused after tuning. The results do not estimate accuracy on unseen contracts. Four further IP exclusions are tested separately. Full-document sample results are separate from those 44 clause cases.

| Sample, both EN and BM | Critical | High | Medium | Fair | Score |
| --- | ---: | ---: | ---: | ---: | ---: |
| Employment | 2 | 3 | 1 | 1 | 76 |
| Tenancy | 1 | 3 | 1 | 1 | 65 |
| Freelance | 2 | 3 | 1 | 1 | 76 |

## Issues resolved

- Negated unlimited revisions and separately quoted scope changes produced warnings in both languages. Added exclusions and regression cases.
- A lost security sum, lost wang cagaran and the verb memotong were missed. Added synonyms and inflections.
- The Malay freelance sample missed menamatkan and its negotiation question. Updated the termination rule and checked the expected question count.
- Explicit exclusions for personal IP and deferral of copyright transfer now have regression tests.
- Theme transitions briefly reduced contrast. Removed the colour transition and checked both themes with axe-core.
- The last two questions spilled onto a separate report page. Reserved space for the questions section and rendered the sample again.
- Fixed the DOCX streaming type declaration and a redundant static/dynamic import. Browser cancellation originally raced the short processing interval. The test now controls the clock.

## Residual limits

The engine may miss cross-clause conditions, synonyms, implied obligations, absent protections and complex exceptions. Roles, severity and extracted numbers need human review. A PDF page with some text can still contain unreadable image-only clauses. PDF output uses a Latin font and substitutes unsupported characters. Use Markdown to preserve Unicode. Cancellation cannot undo a request already sent. Browser quota can prevent history persistence. Real Gemini availability, performance against independently annotated contracts, assistive technology usability and public deployment remain unverified.
