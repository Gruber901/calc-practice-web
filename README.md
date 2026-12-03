# Calculus Practice (web)

The browser version of the Calculus Practice desktop app: Home, Learn, Flashcards, Quiz and
Graphs, with optional accounts that sync your level, Custom deck, your own cards and quiz
history across devices. Vite + React + TypeScript, KaTeX for math, Plotly for graphs,
Supabase for sign-in and storage. It deploys as a static site to GitHub Pages.

## Content comes from the desktop repo
The desktop project (`../free_coding_project`) holds the source of truth for content. After
editing lessons or cards there, refresh this project's copies and commit them:

```
npm run sync                                                  # JSON, icons, fonts, hand-made thumbnails
cd ../free_coding_project
python ../calc-practice-web/scripts/export_figures.py         # lesson figures -> public/figures
python ../calc-practice-web/scripts/export_thumbnails.py      # gallery thumbnails -> public/thumbnails
```

The two Python scripts reuse the desktop's matplotlib drawing code, so run them with the
desktop app's Python. Set `DESKTOP=<path>` if the desktop repo is somewhere else.

## Develop
```
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: every math string renders in KaTeX, sync merge rules
npm run build      # typecheck + production build into dist/
```

## Accounts (optional)
Without Supabase settings the site runs guest-only: everything is saved in the browser and
no Sign in button appears. To turn accounts on:

1. Create a free project at supabase.com.
2. In its SQL editor, run `supabase/migrations/001_init.sql`, then `002_grants.sql`. They create `profiles`,
   `user_cards` and `quiz_entries`, each locked to its owner by row-level security.
3. Under Authentication → URL Configuration, set the Site URL to the deployed address and
   add `http://localhost:5173/` to the redirect URLs. Email sign-in links work out of the
   box. Google needs its provider enabled under Authentication → Providers, with an OAuth
   client from Google Cloud.
4. Copy `.env.example` to `.env.local` and fill in the project URL and anon key (Project
   Settings → API). For the deployed site, add the same two values as repository
   **variables** (Settings → Secrets and variables → Actions → Variables). The anon key is
   meant to be public, because row-level security protects the data.

The first time a device signs in, anything done there as a guest is added to the account.
After that, the account is the source of truth and is pulled on each visit. Signing out
resets the device to a fresh guest.

## Deploy
Push to `main` on GitHub. `.github/workflows/deploy.yml` tests, builds and publishes to
Pages. In the repo, set Settings → Pages → Source to **GitHub Actions**. Routes use `#/…`,
so any static host works with no rewrite rules.

## Not ported (yet)
- The guided app tour
- Two graphs that the desktop app also hides (Sequence Limits, Radius of Convergence)
