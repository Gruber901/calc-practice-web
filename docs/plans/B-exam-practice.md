# Plan B: Exam-style practice, size L

## Context
Part of the Calculus Practice growth roadmap. Step 1 (findable and shareable) is shipped. The user chose plans B (exam-style practice), C (content) and D (polish). Each plan can be built, tested and shipped on its own. Recommended order: D, then C (can run in parallel with D), then B.

**Status: B1–B3 implemented** (ahead of D, on the current layout). Differences from the plan: `@cortex-js/compute-engine` is pinned to 0.30.2 (the current release is over 5 MB minified), and the generator tests check answers by numeric differentiation and integration instead of the engine's own `D`, which is unreliable in 0.30. "Check answers: As I go / At the end" in the setup is the practice mode. Techniques gets an integration-by-parts generator.

Follow `CLAUDE.md`: the content JSON in `src/content/` is the source of truth, `npm test` checks that every math string renders in KaTeX, screens must not save anything while the tour runs, and each file keeps its existing line endings.

## Dependencies
- **Build after Plan D.** D and B both touch `Quiz.tsx` and theme.css, so B's math input should be built on D's phone layout (bottom tab bar, `--tabbar-h`).
- Generated questions carry real card `topicIds`, so they feed `weakTopics` (`src/lib/quiz.ts`) and Home's existing "Quiz these" card (`/quiz?weak=1`).
- Needs no Supabase migration.

**Goal:** practice that looks like an exam: type the answer (not multiple choice), endless generated problems, and worked steps after a miss.

Ship it in three parts:
- **B1:** math input, answer checker, and generated derivatives.
- **B2:** integrals and series generators.
- **B3:** step-by-step solutions.

### B1: Free response, answer checker, derivatives
- **Dependencies:** `mathlive` (input) plus `@cortex-js/compute-engine` (parse MathJSON and evaluate). Both are lazy-loaded in one chunk, the way Graphs loads Plotly.
  - `vite.config.ts`: give them their own chunk name and a Workbox runtime-cache rule like Plotly's, so they work offline after first use.
- **New `src/lib/check.ts`:** `equivalent(userExpr, answerExpr, { vars: ["x"], constant?: true })`.
  - Evaluate both at about 8 sample points inside the function's domain (skip NaN/∞, retry other points).
  - Compare with a relative tolerance of 1e-6.
  - For antiderivatives (`constant: true`), require `user − answer` to be the same constant at every point, so "+C" and different constants both pass.
  - Returns `"right" | "wrong" | "unparsable"`.
- **New `src/lib/generate/`:**
  - `rng.ts`: seeded mulberry32 returning the existing `Rng` type.
  - `derivatives.ts`: templates (power, product, quotient, chain over sin/cos/e^x/ln, with random coefficients). Each yields `{ id: "gen:deriv:<seed>", promptLatex, answer (MathJSON/latex), topicIds: ["d-chain", …] }`. The `topicIds` are real card ids, so `weakTopics` and Info links work.
- **`src/lib/quiz.ts`:**
  - `Question` gets `kind?: "choice" | "expr"`, `expr?: { answer, constant }`, and `steps?`.
  - `grade()` takes `answers: (number | string | null)[]`. Expr answers are graded by `check.ts`, run asynchronously before `grade()` because the checker module is lazy.
- **`src/screens/Quiz.tsx`:**
  - Setup gets a "Question style" row: Multiple choice (today) / Type your answer.
  - "Type your answer" draws from generators for the ticked units (Derivatives first, more in B2).
  - New `components/MathAnswer.tsx` wraps `<math-field>` with a "Check" button.
  - In practice mode, give feedback immediately per question. In a quiz, grade at the end as today.
- **`src/lib/userData.ts` `saveQuiz`:** don't add `gen:` ids to `progress.quiz`. They aren't in the progress totals, and the list would grow forever. Results still go into `quizHistory`, so weak topics learn from them.

### B2: More generators
- **`generate/integrals.ts`:** pick an F from templates (the same building blocks), present f = F′, and expect F with `constant: true`. Also definite integrals with a numeric answer.
- **`generate/series.ts`:**
  - Choice-style generated items: "converges/diverges" plus "which test": p-series, geometric, ratio-friendly n!/rⁿ, alternating.
  - An expr item for sums of geometric series.

### B3: Worked steps
- Generators emit `steps: { latex, rule, topicId? }[]` while they build the problem, so the steps are exact rather than guessed.
- **`Quiz.tsx` `ReviewCard`** (and practice feedback): after a wrong answer, show a "Show steps" toggle like `ExampleBlock`. Each rule links to its topic with `topicPath`.
- Static lesson and card questions keep their `feedback` plus the existing AskAI button.

### Data and sync
No schema change. Generated results ride in the existing `quiz_entries.entry` jsonb.

### Tests
- **`tests/check.test.ts`:**
  - Equivalent forms: `2sin x cos x` vs `sin 2x`, `x·x` vs `x^2`, `ln|x|` domain, "+C" and a different C.
  - Wrong answers rejected.
  - Garbage gives `unparsable`.
- **`tests/generate.test.ts`:**
  - The same seed gives the same problem.
  - 500 seeds per generator: every prompt and step renders in KaTeX (reuse `texError`), and the generator's own answer passes `equivalent` against the derivative or integral computed independently by compute-engine.
  - `topicIds` exist in the store.
- **`tests/quiz` additions:** `grade` with mixed answer kinds; `saveQuiz` skips `gen:` ids in progress.

### Browser check
- `web`: run a "Type your answer" quiz on desktop and at mobile width (MathLive virtual keyboard).
- `preview`: open it once, go offline, reload, and check that free response still works (the chunk is cached).

### Risks and open questions
- **Bundle size:** decided. The user accepts MathLive plus compute-engine (several hundred KB, lazy-loaded and cached), so the hand-written evaluator alternative is not needed.
- **Generator coverage:** decided. The user wants derivatives, integrals and series, in that order: derivatives in B1, then integrals and series in B2.
- Should "Type your answer" also be offered inside lessons ("More practice" under the questions), or stay in Quiz only? (Recommended: Quiz only for B1.)
- **False negatives:** domain edge cases may mark a correct answer wrong. Keep a "Report" link (already on the question page) so these come back.
