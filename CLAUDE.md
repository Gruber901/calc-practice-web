# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview
The browser version of the "Calculus Practice" desktop app: Home, Learn, Flashcards, Quiz and Graphs, with optional Supabase accounts. Vite + React 19 + TypeScript, KaTeX for math, Plotly for graphs, react-router with `#/…` routes. It deploys as a static site to GitHub Pages (`Gruber901/calc-practice-web`) from `main` via `.github/workflows/deploy.yml` (test, build, publish).

Most of `src/lib` is a port of a desktop module (`../free_coding_project/app/…`); each file's header comment names it. Keep behaviour in step with the desktop app unless the user asks otherwise. The desktop repo is reference only: work happens here.

## Commands
- `npm run dev`: dev server on http://localhost:5173 (`.claude/launch.json` entry `web`, so use preview_start `web`)
- `npm test`: Vitest (`tests/`): every math string in the content renders in KaTeX, level rules, guest→account sync merge
- `npm run typecheck`, `npm run build` (typecheck + production build into `dist/`)
- `npm run sync`: copy content from the desktop repo (see below)

## Content is copied from the desktop repo, never edited here
`src/content/` (topics and lessons JSON), `public/figures/` + `src/figures.json`, `public/thumbnails/`, the icons and fonts are all generated from `../free_coding_project` and committed (CI only has Node). To change content, edit it in the desktop repo, then:
- `npm run sync`: JSON, icons, fonts, hand-made thumbnails
- `python scripts/export_figures.py` and `python ../calc-practice-web/scripts/export_thumbnails.py` (the second run from the desktop root): these use the desktop app's matplotlib code, so run them with that project's Python

`DESKTOP=<path>` overrides the desktop location for all three.

## Architecture
- `src/App.tsx`: nav bar, routes, first-run level dialog, tour offer, About / Feedback. Graphs is lazy-loaded (Plotly is large).
- `src/lib/content.ts`: `store()` over the bundled JSON (topics, outline, lessons, levels, units, figure lookup). Levels: `calc1` only, or `calc2` = everything.
- `src/lib/userData.ts`: the single user store (level, Custom deck, own cards, quiz history, last lesson, tourSeen) in localStorage key `calc-practice/user-data`, read with `useUserData()` and changed with `update()`.
- `src/lib/sync.ts` + `supabase.ts`: optional accounts. With no `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` the site is guest-only and shows no Sign in button. On the first sign-in on a device, the guest data merges into the account (`mergeGuest`); after that the account is the source of truth. Schema: `supabase/migrations/` (RLS per owner). Sign-in is by emailed link only.
- `src/lib/quiz.ts`, `search.ts`, `userCards.ts`, `mathSymbols.ts`: quiz building/grading/weak topics, global search, the user's own cards, card-editor symbols.
- `src/lib/math.ts` + `components/Math.tsx`: `$…$` text and `latex` fields drawn by KaTeX (`Rich`, `Tex`, `Formula`). Content is written for matplotlib mathtext, so `toKatex` fixes the spelling differences.
- `src/screens/`: one component per tab. `src/components/`: dialogs (DeckPicker, CardEditor, LevelDialog, AboutDialog, Account), FlipCard, LessonBlocks (one renderer per lesson block type), SearchBar, Tour.
- `src/graphs/`: `registry.ts` (`GRAPHS`, `hidden` entries stay out of the gallery) and one component per graph, built on `Plot.tsx`/`GraphLayout.tsx`. `lessonId` must match an outline lesson.
- Tour: `lib/tour.ts` (active flag) + `components/Tour.tsx` (steps target elements with a `data-tour` attribute). While it runs, screens must not save anything.
- `src/lib/analytics.ts`: GoatCounter page counts, deployed site only (nothing from localhost or dev). `src/lib/feedback.ts`: Google Forms feedback with a localStorage outbox; Type/Where values must match the form's options exactly.
- Styles: `src/styles/theme.css`.

## Notes
- `.env.local` holds the real Supabase URL and anon key. Never commit it (it's gitignored) and don't echo its values.
- `vite.config.ts` uses `base: "./"` so the build works under the Pages project path.
