-- Retraced · private encrypted subject vault
--
-- One row per enrolled subject. The biometric template column holds AES-256-GCM
-- ciphertext produced in the browser. There is no key column, because the key
-- never leaves the reader's device, and no server side function can decrypt this
-- table even if it wanted to.
--
-- Safe to run more than once.

-- ------------------------------------------------- encrypted_subject_vault
create table if not exists public.encrypted_subject_vault (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- What the operator typed. Not biometric, safe to read in the clear, and it is
  -- what the identification line shows when a match lands.
  display_name text not null,
  -- Non identifying metadata, shown in the Inspect drawer.
  template_version smallint not null default 1,
  tile_count integer not null default 0,
  descriptor_bytes integer not null default 0,
  key_origin text not null default 'generated'
    check (key_origin in ('generated', 'passphrase')),
  -- AES-256-GCM. Base64 so the row is portable and inspectable as text.
  ciphertext text not null,
  iv text not null,
  algorithm text not null default 'AES-256-GCM'
    check (algorithm = 'AES-256-GCM'),
  -- SHA-256 over the plaintext template, so a re-enrolment of the same finger
  -- can be spotted without decrypting anything.
  template_checksum text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vault_name_not_blank check (length(btrim(display_name)) > 0),
  constraint vault_ciphertext_present check (length(ciphertext) > 0),
  constraint vault_iv_shape check (length(iv) > 0)
);

create index if not exists encrypted_subject_vault_user_idx
  on public.encrypted_subject_vault (user_id, created_at desc);

create unique index if not exists encrypted_subject_vault_user_name_idx
  on public.encrypted_subject_vault (user_id, lower(btrim(display_name)));

-- ------------------------------------------------------------- RLS
-- Four policies, one per verb, every one anchored on auth.uid(). There is no
-- policy for anon, so an anonymous request sees an empty set rather than an
-- error, and no policy grants anything beyond the caller's own rows.
alter table public.encrypted_subject_vault enable row level security;
alter table public.encrypted_subject_vault force row level security;

drop policy if exists "vault select own" on public.encrypted_subject_vault;
create policy "vault select own" on public.encrypted_subject_vault
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "vault insert own" on public.encrypted_subject_vault;
create policy "vault insert own" on public.encrypted_subject_vault
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "vault update own" on public.encrypted_subject_vault;
create policy "vault update own" on public.encrypted_subject_vault
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "vault delete own" on public.encrypted_subject_vault;
create policy "vault delete own" on public.encrypted_subject_vault
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ------------------------------------------------------- updated_at
create or replace function public.touch_encrypted_subject_vault()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists vault_touch_updated_at on public.encrypted_subject_vault;
create trigger vault_touch_updated_at
  before update on public.encrypted_subject_vault
  for each row execute function public.touch_encrypted_subject_vault();

-- ------------------------------------------------------------ grants
-- Column level on purpose: the API cannot even address a column that does not
-- exist here, so a client cannot invent a plaintext template field.
revoke all on public.encrypted_subject_vault from anon;
grant select, insert, update, delete on public.encrypted_subject_vault to authenticated;
