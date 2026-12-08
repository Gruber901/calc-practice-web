-- Progress for Home's progress bars (src/lib/userData.ts Progress):
-- {quiz, cards, lessonQs: id lists, seeded: bool}. Null until the app first saves it.
-- Run this in the Supabase SQL editor before deploying the site version that sends it.
alter table public.profiles add column if not exists progress jsonb;
