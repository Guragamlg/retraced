-- Retraced · GEMS Edge Bio
-- Database schema, RLS policies, signup trigger and storage provisioning.
-- Safe to run more than once: every statement is idempotent.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  email text,
  organization text,
  preferred_theme text not null default 'dark'
    check (preferred_theme in ('dark', 'light', 'high-contrast', 'low-contrast')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles delete own" on public.profiles;
create policy "profiles delete own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

-- ------------------------------------------------------- enrolled_subjects
create table if not exists public.enrolled_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_code text not null,
  display_name text not null,
  cohort_or_role text,
  notes text,
  created_at timestamptz not null default now(),
  constraint enrolled_subjects_code_not_blank check (length(btrim(subject_code)) > 0)
);

create index if not exists enrolled_subjects_user_idx
  on public.enrolled_subjects (user_id, created_at desc);
create unique index if not exists enrolled_subjects_user_code_idx
  on public.enrolled_subjects (user_id, subject_code);

alter table public.enrolled_subjects enable row level security;

drop policy if exists "subjects select own" on public.enrolled_subjects;
create policy "subjects select own" on public.enrolled_subjects
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "subjects insert own" on public.enrolled_subjects;
create policy "subjects insert own" on public.enrolled_subjects
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "subjects update own" on public.enrolled_subjects;
create policy "subjects update own" on public.enrolled_subjects
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "subjects delete own" on public.enrolled_subjects;
create policy "subjects delete own" on public.enrolled_subjects
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ------------------------------------------------------------- scan_logs
create table if not exists public.scan_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  model_used text not null
    check (model_used in ('mobilenet_v2', 'resnet50', 'consensus')),
  predicted_subject text,
  confidence numeric(6, 4),
  top_k jsonb not null default '[]'::jsonb,
  inference_ms numeric(10, 3),
  clahe_enabled boolean not null default true,
  threshold_used numeric(5, 2),
  status text not null check (status in ('verified', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists scan_logs_user_created_idx
  on public.scan_logs (user_id, created_at desc);
create index if not exists scan_logs_user_status_idx
  on public.scan_logs (user_id, status);

alter table public.scan_logs enable row level security;

drop policy if exists "logs select own" on public.scan_logs;
create policy "logs select own" on public.scan_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "logs insert own" on public.scan_logs;
create policy "logs insert own" on public.scan_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "logs update own" on public.scan_logs;
create policy "logs update own" on public.scan_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "logs delete own" on public.scan_logs;
create policy "logs delete own" on public.scan_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ------------------------------------------------- signup profile trigger
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, email)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    ),
    new.email
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- --------------------------------------------------- models storage bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'models',
  'models',
  true,
  104857600,
  array['application/octet-stream', 'application/json', 'application/wasm', 'text/plain']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 104857600,
      allowed_mime_types = array['application/octet-stream', 'application/json', 'application/wasm', 'text/plain'];

drop policy if exists "models public read" on storage.objects;
create policy "models public read" on storage.objects
  for select to public
  using (bucket_id = 'models');

drop policy if exists "models authenticated write" on storage.objects;
create policy "models authenticated write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'models');

drop policy if exists "models authenticated update" on storage.objects;
create policy "models authenticated update" on storage.objects
  for update to authenticated
  using (bucket_id = 'models')
  with check (bucket_id = 'models');

drop policy if exists "models authenticated delete" on storage.objects;
create policy "models authenticated delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'models');

-- ------------------------------------------------------- data API grants
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.enrolled_subjects to authenticated;
grant select, insert, update, delete on public.scan_logs to authenticated;

-- --------------------------------------------------------------- helpers
create or replace function public.get_email_verification_summary()
returns table (total bigint, confirmed bigint)
language sql
security invoker
set search_path = ''
as $$
  select count(*) as total, count(*) filter (where email_confirmed_at is not null) as confirmed
  from auth.users
  where id = auth.uid();
$$;
