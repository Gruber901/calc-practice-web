# Plan D: Polish, size M

## Context
Part of the Calculus Practice growth roadmap. Step 1 (findable and shareable) is shipped. The user chose plans B (exam-style practice), C (content) and D (polish). Each plan can be built, tested and shipped on its own. Recommended order: D, then C (can run in parallel with D), then B.

**Status: D1–D4 implemented.** Answers to the open questions, as recommended: formulas shrink to at most 60%, the dark-pages toggle is in About, and only the question figures have alt text so far. Differences from the plan:
- **Long flashcard formulas break before they shrink far.** `useFitWidth` shrinks a too-wide line down to 80%. Below that, the line may break after its `=`, `⇔`, `+` and so on, at 80% size: KaTeX already splits a formula into `katex-base` chunks there. Only then does it shrink further, down to 60%. A card name or line written as `\mathrm{…}` text gets break points between words (`breakableText` in `lib/math.ts`, checked in KaTeX by `tests/katex.test.ts`). One content edit was needed: the trig substitution card uses `\Rightarrow` in place of `,\ \ `.
- **Remaining overflow** (audit at 375×812 and 360×640, every card): no line is still too wide. About ten cards are taller than the face at 375×812, and more at 360×640. They scroll inside the card, from the top.
- **Tour offer.** `shouldOfferTour` (`lib/firstVisit.ts`) also takes `choseLevelThisVisit`, so people who picked a level before don't suddenly get the offer.
- **Level banner.** It doesn't show on Home, which has its own level buttons. While it shows, the fixed-height screens subtract its height (`--banner-h`). Dismissing it lasts for the visit only.

**Walkthrough findings (375×812), all fixed:**
- Flashcard math was cut off at the right and, in tall cards, at the top.
- The Flashcards page was 18 px wider than the screen. The card's slide-in animation overflowed, and the phone browser widened the page, so the tab bar slid partly off screen. Fixed with `.main { overflow-x: clip }`.
- The grade buttons wrapped onto three rows. They're now one row.
- The keyboard-shortcut hint now hides on touch screens.
- Graph sliders were 16 px tall. They're now 44 px on touch screens.
- In the card editor, the "Show my answer as a math equation" checkbox wrapped onto a line of its own.
- In quiz review, long math choices were squeezed by the "× Your answer" mark. The mark now moves under the choice.
- The tour's Lessons step had no target on phones; it now points at ☰ Lessons. The tour also has phone wording for its decks, search and About steps, and bubbles stay above the tab bar.

Checked and fine: the graph panel stacks above the plot on phones, every graph control has a label, and no screen is wider than the phone.

Follow `CLAUDE.md`: the content JSON in `src/content/` is the source of truth, `npm test` checks that every math string renders in KaTeX, screens must not save anything while the tour runs, and each file keeps its existing line endings.

## Dependencies
- **Do this first.** Plan B builds its Quiz UI on D's phone layout.
- D1a may split long `latex` strings in `src/content/topics/**`, which Plan C also edits. Coordinate the two.
- Needs no Supabase migration. The dark-pages preference stays on the device (a localStorage key), not in the synced `UserData`.

**Goal:** the app works well on a phone, with a keyboard and with a screen reader, and a first-time visitor lands on content, not a modal.

### D1: Mobile walkthrough
- **Process:** `web`, `resize_window` mobile (375×812), then walk Home → Learn (a lesson, a topic, the outline) → Flashcards (flip, grade, DeckPicker, CardEditor) → Quiz (setup, question, results) → Graphs (gallery and every graph) → dialogs (Level, About, Account, Share manual copy, Tour). Record each issue with a screenshot in the plan doc, then fix it.
- **Likely fixes**, from the CSS (the only breakpoints are 1150/1000/800/560 px):
  - **Flashcards:**
    - The 5 grade buttons with `gap: 16` should wrap or tighten.
    - Hide the keyboard-shortcut hint on `(pointer: coarse)`.
  - **Graphs `GraphLayout`:** the side panel should stack under the plot. Check that the sliders are touch-sized (≥44 px).
  - **Tour steps:** check that they target elements still visible at phone width.

### D1a: Flashcard math cut off on phones (asked for by the user)
**Causes in today's CSS:**
- `.flipcard .face` is a flex column with `justify-content: center` and `overflow: auto`. When the content is taller than the face, it overflows *above* the top edge, where scrolling can't reach it (the well-known centered-flex overflow problem).
- `.big-math` has `overflow-y: hidden`, so tall formulas get clipped (`\frac`, `\int` with limits, multi-line `latex` arrays).
- With 34 px math and 32 px of face padding, only about 280 px of width is left at 375 px.
- `.flash` is `height: calc(100vh - var(--nav-h))`. On phones `100vh` includes the browser's toolbars, so the bottom of the card sits under them.

**Recommended fix:** shrink the formula first, then scroll inside the card. Don't let the card grow: both faces are `position: absolute` inside a fixed-height 3D flip, and the `overflow-y: clip` fix for the mid-flip jump depends on that height.
- **theme.css:**
  - Centering: wrap the face content in a `.face-body` child with `margin: auto 0`. It centers when the content fits and scrolls from the top when it doesn't. (`justify-content: safe center` also works in newer browsers.)
  - `.big-math { overflow-y: visible }`.
  - Under `max-width: 560px`:
    - Face padding drops to 16 px.
    - `.big-math` drops to 26 px.
    - `.front-text` and `.answer-text` drop to 24 px.
    - `.note` drops to 17 px.
  - Height: `.flash { height: calc(100dvh - var(--nav-h) - var(--tabbar-h)) }`, with the current `100vh` line kept before it as the fallback.
- **`FlipCard.tsx`:** a small `useFitWidth` hook.
  - After each render, and on resize via `ResizeObserver`: if a `.big-math` line is wider than the card (`scrollWidth > clientWidth`), lower that line's `font-size` to fit, down to 60% of the normal size at most.
  - A line that is still too wide scrolls sideways inside itself (its `overflow-x: auto` is already there).
  - It runs on both faces and re-runs when `card` changes.
  - KaTeX sizes everything in `em`, so scaling the container's font scales the whole formula cleanly.
- **Check at 375×812 and 360×640:**
  - Run a one-off console script on `#/flashcards` that steps through every card and logs the ones that still overflow: the face's `scrollHeight > clientHeight`, or a line stuck at the 60% floor.
  - Fix the worst by hand, for example by splitting a very long `latex` string into an array of lines in `src/content/topics/**` (`npm test` re-checks it in KaTeX).
  - Check these by eye:
    - the Taylor/Maclaurin series cards
    - partial fractions
    - trig substitution and integration by parts
    - a long user card in the CardEditor preview (`.editor-preview .flipcard`)

### D1b: Nav bar on phones (asked for by the user)
Today, below 800 px, `.nav` (brand, 5 tabs, search, About / Feedback, Sign in) gets `overflow-x: auto`, so you have to scroll sideways to find things.

**Recommended:** a bottom tab bar plus a slim top bar, below 700 px.
- **Bottom tab bar:**
  - `App.tsx` renders the same `TABS` a second time as `<nav className="tabbar">`. It shows only on phones, and the top tabs hide there.
  - 5 equal tabs with an icon and a short label (Home, Learn, Cards, Quiz, Graphs). Icons are small inline SVGs, no icon library.
  - Fixed to the bottom, at least 48 px tall, with `padding-bottom: env(safe-area-inset-bottom)` for iPhones. That needs `viewport-fit=cover` in the viewport meta in `index.html`.
  - A `--tabbar-h` variable (0 on desktop) feeds `.main`'s bottom padding and the `.flash` and `.graph-plot` heights.
- **Top bar on phones:**
  - Left: "Calculus Practice".
  - Right: a search icon that opens `SearchBar` as a full-width overlay with its results.
  - Right: a "⋯" More button that opens a small menu with About / Feedback, Install app (when it's offered), and the account item (Sign in, or the email plus Sign out, from `Account.tsx`).
- **Why this rather than a hamburger menu or a two-row header:**
  - The tabs stay visible and one tap away; a hamburger hides the main navigation.
  - It costs less height than two header rows, which matters on the fixed-height Flashcards screen.
- **Tour (`components/Tour.tsx`):**
  - `measure()` already keeps only the *visible* elements that have a step's `data-tour`. So both copies get the same attribute:
    - `data-tour="search"` on the desktop `SearchBar` and on the phone search icon.
    - `data-tour="about"` on the desktop About button and on the "⋯" button.
  - No step has to open a menu.
  - Where a step's text names a place ("About / Feedback in the top bar"), it gets phone wording, picked with `matchMedia("(max-width: 700px)")`.
  - No step targets the nav tabs today. If one is added later, both copies of the tab get the attribute.
  - Check that `place()` never puts a bubble under the bottom bar, by treating `--tabbar-h` as space it can't use.
- **Files:**
  - `App.tsx`: tab bar, More menu, phone search toggle.
  - New `components/MoreMenu.tsx`.
  - `SearchBar.tsx`: an overlay mode.
  - `Account.tsx` and `InstallApp.tsx`: menu-item versions.
  - `index.html`: the viewport meta.
  - theme.css: `.tabbar`, `--tabbar-h`, and phone rules that replace the `overflow-x: auto` nav rule.

### D2: Accessibility
- **Keyboard:**
  - Add `:focus-visible` rings for buttons, links and `.choice` labels. theme.css:51 sets `outline: none` on inputs, which relies on a border colour.
  - `FlipCard`: `tabIndex={0}`, Enter/Space on focus.
  - Dialogs: focus the first control and return focus on close (`DeckPicker`, `CardEditor`, `AboutDialog`, `Account`).
  - A "Skip to content" link before `.nav`.
- **Screen readers:**
  - KaTeX MathML is already emitted. Verify it with NVDA/Narrator on a lesson.
  - `Figure` gets real alt text: add an `alt` to entries in `src/figures.json` (or the block's `figure` spec) and pass it through `content.figure()`. Start with question figures.
  - The quiz score and the "Correct / Not quite" feedback get `aria-live="polite"`.
  - The Graphs sliders already use inputs; check that they have labels.
- **Contrast:**
  - `--paper-muted #8c8a82` on `--paper #fafaf7` is about 3.4:1, under AA for the 15–17 px text it is used for (hints, "Report an error"). Darken it to about `#6b6962`.
  - Check `--out-of-level`, `--text-disabled` (disabled is exempt) and `--paper-choice` with text.
- **New `tests/contrast.test.ts`:**
  - Parse the `:root` tokens in `theme.css`.
  - Assert WCAG ratio ≥4.5 for a listed set of text/background pairs: text/bg, text-muted/bg, paper-text/paper, paper-muted/paper, card-ink/card.
  - If D3 is built, run the same check for the dark-paper set.

### D3: First visit: content before the dialog
- Today `App.tsx` shows the modal `LevelDialog` whenever `user.level === null`, on any route, including a shared lesson link.
- **Change:** no modal. Show an inline, dismissible banner at the top of `main`: "Studying for Calc 1 or Calc 2? [Calc 1] [Calc 2]". Until then the app behaves as Calc 2, as it already does with `level: null`.
  - Home keeps its level buttons.
  - `LevelDialog.tsx` becomes `LevelBanner.tsx`.
- **The tour offer** (`offerTour`) waits until a level is chosen **and** the visitor has opened a second screen, or is on Home. It never appears on top of the page they arrived at from a link.
- **Flashcards** `pinned` logic (comment at Flashcards.tsx:57) still works. A shared card is dealt first whether or not they pick a level.
- **Tests:** none of this is pure logic. A small `tests/firstVisit.test.ts` for a pure `shouldOfferTour({ level, tourSeen, screensSeen, path })` helper, extracted from App.

### D4: Dark option for paper pages (recommended, small)
- **Recommendation:** worth doing. Learn and Quiz are where people spend the most time, often at night, and going from the dark nav to bright paper is the jarring part. A full light theme is **not** worth it: nobody has asked, and it doubles the contrast and QA work.
- **How:** in theme.css, a `[data-paper="dark"]` block overrides `--paper*`, `--card*`, `--right/wrong/reveal-*`, `--paper-choice` and `--figure-ray`. Every paper style already uses these tokens.
  - The pre-drawn PNG figures and the flashcard faces stay light: `.figure img` gets a white rounded backing with padding, so they read as inset pictures. The card faces can go dark through `--card`/`--card-ink`.
  - KaTeX inherits `color`, so the math needs nothing.
- **Setting:** a "Pages: Light / Dark" toggle in About (or the account menu). Stored per device in a new localStorage key `calc-practice/prefs`, not in `UserData`: it's a display preference, needs no sync and no migration. Default Light, unchanged for everyone. `main.tsx` applies `document.documentElement.dataset.paper` before the first render (no flash).

### Browser check
- `web` at mobile and desktop widths, every tab.
- Tab through Home → lesson → quiz with the keyboard only.
- Open `#/learn/ftc` in a fresh profile: the lesson shows with the banner, and no modal or tour appears until a second screen.
- Toggle dark pages: check lessons, quiz review colors, figures and cards.

### Risks and open questions
- **Phone nav:** decided. The user approved the bottom tab bar.
- Long formulas on flashcards shrink to at most 60% of their size, then scroll inside the card. OK?
- **First visit:** decided. The user approved replacing the level pop-up with the banner. With no level chosen the app shows everything (Calc 2), so watch whether fewer people pick a level.
- Is the dark-pages toggle in About/Feedback discoverable enough, or should it sit on Home next to the level?
- Alt text for every lesson figure is a lot of writing. Do question figures first and the rest over time?
