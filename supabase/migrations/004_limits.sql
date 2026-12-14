-- Size limits. The anon key ships in the site, so anyone who signs up can write to their own
-- rows straight through the API, skipping the app. RLS keeps them to their own rows; these
-- keep them from filling the database. Each limit is far above what the app ever writes:
-- all of the bundled content is about 0.5 MB, a quiz has at most 20 results, and the card
-- editor caps its fields (components/CardEditor.tsx).
-- NOT VALID: existing rows aren't checked, every new or changed row is.
-- Run this in the Supabase SQL editor (it doesn't depend on a site deploy).

alter table public.profiles
  add constraint profiles_progress_size    check (progress is null or octet_length(progress::text) <= 262144) not valid,
  add constraint profiles_custom_deck_size check (custom_deck is null or octet_length(custom_deck::text) <= 65536) not valid,
  add constraint profiles_last_lesson_len  check (last_lesson is null or length(last_lesson) <= 200) not valid;

alter table public.user_cards
  add constraint user_cards_id_len    check (length(id) <= 64) not valid,
  add constraint user_cards_card_size check (jsonb_typeof(card) = 'object' and octet_length(card::text) <= 32768) not valid;

alter table public.quiz_entries
  add constraint quiz_entries_entry_size check (jsonb_typeof(entry) = 'object' and octet_length(entry::text) <= 32768) not valid;

-- At most 1000 cards per user. Upserts of cards the user already has still go through
-- (the app re-sends all of them), so only a new card past the limit is refused.
create or replace function public.limit_user_cards() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_cards where user_id = new.user_id and id = new.id)
     and (select count(*) from public.user_cards where user_id = new.user_id) >= 1000 then
    raise exception 'card limit reached (1000 per user)';
  end if;
  return new;
end $$;

drop trigger if exists limit_user_cards on public.user_cards;
create trigger limit_user_cards before insert on public.user_cards
  for each row execute function public.limit_user_cards();
