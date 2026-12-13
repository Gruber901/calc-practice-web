# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview
"Calculus Practice" in the browser: Home, Learn, Flashcards, Quiz and Graphs, with optional Supabase accounts. Vite + React 19 + TypeScript, KaTeX for math, Plotly for graphs, react-router with `#/…` routes. It deploys as a static site to GitHub Pages (`Gruber901/calc-practice-web`) from `main` via `.github/workflows/deploy.yml` (test, build, publish).

This repo is the only place the app is developed. It began as a port of an older desktop app (`../free_coding_project`), which is now frozen legacy: never read, edit, sync from, or try to keep in step with it. All features and content changes are made here.

## Commands
- `npm run dev`: dev server on http://localhost:5173 (`.claude/launch.json` entry `web`, so use preview_start `web`)
- `npm test`: Vitest (`tests/`): every math string in the content renders in KaTeX, level rules, guest→account sync merge, the answer checker, 500 seeds per problem generator (KaTeX, cards, answers checked numerically), WCAG contrast of the theme tokens (light and dark pages), and when the tour is offered. The whole suite takes about 20 s.
- `npm run typecheck`, `npm run build` (typecheck + production build into `dist/`)
- The service worker only exists in a build: to test offline or the update prompt, `npm run build`, then preview_start `preview` (http://localhost:4173). After a page has been opened once it keeps working with the server stopped.

## Content is edited here
- `src/content/topics/*.json` (flashcard topics) and `src/content/lessons/*.json` + `outline.json` (lessons) are the source of truth: edit them directly. `npm test` checks that every math string renders in KaTeX.
- Lesson figures are pre-drawn PNGs in `public/figures/`, listed in `src/figures.json` under `<lesson id>/<block index>` (with an optional `alt` text; question figures have one). A block's `figure` spec in the JSON is not drawn by the site, only the image is. Inserting or removing blocks shifts the indexes, so update the `figures.json` keys to match. A new figure needs a new image (or a Plotly/SVG component).
- Gallery thumbnails are PNGs in `public/thumbnails/`; icons in `public/`, fonts in `src/assets/fonts/`.

## Architecture
- `src/App.tsx`: nav bar, routes, level banner, tour offer, About / Feedback. Graphs is lazy-loaded (Plotly is large).
- Phones (≤700 px): a bottom tab bar (`.tabbar`, `--tabbar-h`) and a slim top bar with a search button (`SearchBar overlay`) and the "⋯" `MoreMenu` (About, Install app, account). Fixed-height screens subtract `--nav-h`, `--tabbar-h` and `--banner-h`. Tour steps target both copies of a control through the same `data-tour`, with `phoneText` where the wording differs.
- First visit: no modal. `LevelBanner` asks Calc 1 or Calc 2 at the top of every screen but Home until a level is picked (until then the app shows Calc 2). The tour is offered by `lib/firstVisit.ts` `shouldOfferTour`: after picking a level, on Home or on the second screen, never over the page a link opened.
- Flashcards: `FlipCard` fits each formula line to the card (`useFitWidth`: shrink to 80%, then break after =, ⇔, +, then shrink to 60%; `breakableText` adds break points between `\mathrm` words). Long content scrolls inside the card. On touch screens a sideways swipe on the card (`useSwipe`) skips to the next card without grading it (it goes to the end of the deck) or goes back to the previous one.
- Accessibility: `:focus-visible` rings, a Skip to content link, `lib/useDialogFocus.ts` (focus into a dialog and back), `aria-live` on answer feedback, alt text for figures from `figures.json` `alt`.
- Dark pages: `lib/prefs.ts` (localStorage `calc-practice/prefs`, this device only, not synced), applied to `<html data-paper>` in `main.tsx` before the first render; toggled in About. `[data-paper="dark"]` in theme.css overrides the paper/card tokens; graph areas and figure images stay light. New paper colours must be tokens with a dark value, and `tests/contrast.test.ts` lists the pairs it checks.
- `src/lib/content.ts`: `store()` over the bundled JSON (topics, outline, lessons, levels, units, figure lookup). Levels: `calc1` only, or `calc2` = everything.
- `src/lib/userData.ts`: the single user store (level, Custom deck, own cards, quiz history, last lesson, tourSeen, progress) in localStorage key `calc-practice/user-data`, read with `useUserData()` and changed with `update()`.
- `src/lib/sync.ts` + `supabase.ts`: optional accounts. With no `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` the site is guest-only and shows no Sign in button. On the first sign-in on a device, the guest data merges into the account (`mergeGuest`); after that the account is the source of truth. Schema: `supabase/migrations/` (RLS per owner). Sign-in is by emailed link only.
- `src/lib/progress.ts` + `components/ProgressTracker.tsx`: Home's gold progress bars. Progress ids only grow (until Reset): quiz ids answered right on the Quiz tab (backfilled once from quiz history), flashcards graded Correct, and lesson questions answered right in Learn. A lesson counts as done at 90% of its questions. Totals follow the level. Synced in `profiles.progress` (migration 003).
- `src/lib/quiz.ts`, `search.ts`, `userCards.ts`, `mathSymbols.ts`: quiz building/grading/weak topics, global search, the user's own cards, card-editor symbols.
- "Type your answer" quizzes (Quiz tab): `src/lib/generate/` makes endless seeded problems (`gen:<kind>:<seed>` ids rebuild them, see `fromId`) for Derivatives, Integrals, Techniques (by parts), Series and Convergence Tests, each with worked `steps` tagged with real card ids. Generated LaTeX must work in KaTeX and in the Compute Engine, which reads `\ln x\cdot x^2` as ln(x·x²): a function with an unbracketed argument is always the last factor of its term (`generate/tex.ts`). `src/lib/check.ts` grades typed answers by evaluating both sides at sample points (antiderivatives may differ by a constant); `components/MathAnswer.tsx` is the MathLive input. Both load lazily in one `mathlive-*.js` chunk, cached on first use like Plotly. `@cortex-js/compute-engine` is pinned to 0.30.2: later releases are over 5 MB. Generated ids stay out of `progress.quiz` but go into the quiz history (weak topics).
- `src/lib/math.ts` + `components/Math.tsx`: `$…$` text and `latex` fields drawn by KaTeX (`Rich`, `Tex`, `Formula`). Content is written for matplotlib mathtext, so `toKatex` fixes the spelling differences.
- `src/screens/`: one component per tab. `src/components/`: dialogs (DeckPicker, CardEditor, LevelDialog, AboutDialog, Account), FlipCard, LessonBlocks (one renderer per lesson block type), SearchBar, Tour.
- `src/graphs/`: `registry.ts` (`GRAPHS`, `hidden` entries stay out of the gallery) and one component per graph, built on `Plot.tsx`/`GraphLayout.tsx`. `lessonId` must match an outline lesson.
- Tour: `lib/tour.ts` (active flag) + `components/Tour.tsx` (steps target elements with a `data-tour` attribute). While it runs, screens must not save anything.
- `src/lib/analytics.ts`: GoatCounter page counts, deployed site only (nothing from localhost or dev). `src/lib/feedback.ts`: Google Forms feedback with a localStorage outbox; Type/Where values must match the form's options exactly.
- Installable app (PWA): `vite-plugin-pwa` in `vite.config.ts` (manifest + Workbox service worker). The app is precached; Plotly (its own `plotly-*.js` chunk, so its name only changes with the package), the typed-answer chunk (`mathlive-*.js`), lesson figures and thumbnails are cached when first opened. `components/UpdatePrompt.tsx` registers it and asks before reloading into a new deploy; `lib/install.ts` + `components/InstallApp.tsx` give Home's Install app button (iOS gets instructions). App icons come from `public/icon.png` via `scripts/app-icons.py`; the link-preview picture is `scripts/og-image.py`. Keep `public/google*.html` (Search Console verification).
- Link-preview pages: `scripts/preview-pages.ts` is a Vite plugin that writes `l/<lesson>/index.html` and `g/<graph>/index.html` into the build, each with that page's own title, description (the lesson's opening sentences, simple math turned into text) and picture, then a script redirect to the `#/` route. Chat apps ignore `#`, so Share links (`lib/share.ts`, built site only) point at these. A new lesson or graph gets its page automatically. The service worker precaches them and must never answer them with the app (`navigateFallbackDenylist`); `index.html` also redirects itself if it is ever served at such an address.
- Styles: `src/styles/theme.css`.

## Notes
- `.env.local` holds the real Supabase URL and anon key. Never commit it (it's gitignored) and don't echo its values.
- `vite.config.ts` uses `base: "./"` so the build works under the Pages project path.
