-- Newer Supabase projects don't grant API roles access to new tables automatically.
-- Signed-in users get table access here; the row-level security policies in 001 still
-- limit each of them to their own rows. Signed-out visitors (anon) get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles     to authenticated;
grant select, insert, update, delete on public.user_cards   to authenticated;
grant select, insert, update, delete on public.quiz_entries to authenticated;
