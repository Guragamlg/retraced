-- Restore full CRUD RLS coverage for profile and audit rows.
-- Run repeatedly without changing existing ownership boundaries.
drop policy if exists "profiles delete own" on public.profiles;
create policy "profiles delete own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "logs update own" on public.scan_logs;
create policy "logs update own" on public.scan_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant update on public.scan_logs to authenticated;
