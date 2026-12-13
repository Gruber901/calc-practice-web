# Plan C: Content (videos), size M

## Context
Part of the Calculus Practice growth roadmap. Step 1 (findable and shareable) is shipped. The user chose plans B (exam-style practice), C (content) and D (polish). Each plan can be built, tested and shipped on its own. Recommended order: D, then C (can run in parallel with D), then B. Nothing here is implemented yet.

Follow `CLAUDE.md`: the content JSON in `src/content/` is the source of truth, `npm test` checks that every math string renders in KaTeX, screens must not save anything while the tour runs, and each file keeps its existing line endings.

## Dependencies
- Can run in parallel with Plan D, but D1a may split long `latex` strings in the same `src/content/topics/**` files that this plan edits (the `video` fields). Merge one before starting the other, or keep them in separate commits.
- Needs no Supabase migration.

**Goal:** every topic and lesson links a good free video.

The Calc 3 / differential equations outline was dropped from this plan at the user's request.

### Videos
- **Data:**
  - Fill `video` on topics in `src/content/topics/**` (one URL each, optional).
  - Lessons get a lesson-level field, `videos?: { url, title, channel, minutes? }[]`, in `src/content/lessons/<id>.json` next to `blocks`. It is **not** a new block: inserting blocks would shift the `src/figures.json` `<lesson>/<index>` keys.
- **`src/lib/content.ts`:** add `videos?` to `Lesson`.
- **`src/screens/Learn.tsx` `LessonPage`:** add a "Watch" row under the title, styled like the "See it:" `GraphLinks`. It links out with `target="_blank"` and no embeds: embeds bring third-party cookies, break offline and load slowly on phones. The topic "Watch video" link stays (`Learn.tsx:89`).
- **Curation rule:** prefer Professor Leonard (full lectures) for lessons, 3Blue1Brown for intuition where one exists (FTC, Taylor series, derivatives), and Khan Academy for single-rule cards.
  - Each URL must be checked live while it is added (YouTube oEmbed `https://www.youtube.com/oembed?url=…` returns the real title and channel). URLs are never written from memory.
  - Work one unit at a time, so each unit is its own small commit.
- **New `scripts/check-videos.ts`** (run by hand, not in CI): runs the oEmbed check over every URL and reports dead links.

### Tests
**`tests/videos.test.ts`** checks that every non-empty `video`/`videos.url`:
- is https on youtube.com/youtu.be/khanacademy.org;
- has no tracking params;
- has `title` and `channel` set.

### Browser check
`web`: open a lesson with videos and a topic page. The links open in a new tab. Check the phone layout of the Watch row.

### Risks and open questions
- **Link rot**, and videos being region-blocked or removed, which is why there is a manual check script.
- Should lesson videos be a single "best" video or up to 3 (short intuition plus a full lecture)?
