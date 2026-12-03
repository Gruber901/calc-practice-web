-- Calculus Practice: per-user data synced from the web app (src/lib/sync.ts).
-- Every table is keyed by the signed-in user and locked down with row-level security,
-- so the public anon key shipped in the site can only ever reach the caller's own rows.

create table if not exists public.profiles (
  user_id     uuid primary key references auth.users on delete cascade,
  level       text check (level in ('calc1', 'calc2', 'both')),
  custom_deck jsonb,                       -- card ids, or null = never saved
  last_lesson text,
  tour_seen   boolean not null default false,
  updated_at  timestamptz not null default now()
);

create table if not exists public.user_cards (
  user_id    uuid not null references auth.users on delete cascade,
  id         text not null,                -- "user-xxxxxxxx", made on the device
  card       jsonb not null,               -- the whole card as the app stores it
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.quiz_entries (
  user_id uuid not null references auth.users on delete cascade,
  taken_at timestamptz not null,           -- the entry's own date, unique per user
  entry   jsonb not null,                  -- {date, level, units, results}
  primary key (user_id, taken_at)
);

alter table public.profiles     enable row level security;
alter table public.user_cards   enable row level security;
alter table public.quiz_entries enable row level security;

create policy "own profile" on public.profiles
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own cards" on public.user_cards
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own quizzes" on public.quiz_entries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Keep only the newest 200 quizzes per user, like the app's local history.
create or replace function public.trim_quiz_entries() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.quiz_entries
   where user_id = new.user_id
     and taken_at < (select taken_at from public.quiz_entries
                      where user_id = new.user_id
                      order by taken_at desc offset 199 limit 1);
  return null;
end $$;

drop trigger if exists trim_quiz_entries on public.quiz_entries;
create trigger trim_quiz_entries after insert on public.quiz_entries
  for each row execute function public.trim_quiz_entries();
