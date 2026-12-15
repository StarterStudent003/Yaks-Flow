-- =====================================================================
-- YAKS TRADING FLOW  |  Supabase foundation  |  2026-12-15
-- Run once in: Supabase Dashboard > SQL Editor > New query > Run.
-- Safe to run again: it only creates what is missing and replaces
-- functions and policies. It never drops a table and never deletes data.
--
-- What it sets up
--   1. profiles + automatic profile for every new user (role is always 'user')
--   2. admin role for admin@yaks.com (promoted here, never from the app)
--   3. Daily Setup Center tables: settings, daily analysis, setups,
--      attachments, version history, confirmed records for Analysis Perfecta
--   4. Row Level Security on everything: only an admin who has passed
--      two-factor (aal2) can read or write trading data
--   5. Server-side rules that mirror the app: valid stop-loss and take-profit
--      side, risk limit, confirmed setups locked
--   6. A private storage bucket for chart screenshots
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Helper functions
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'user',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- In case an older profiles table already exists, make sure every column the app reads is there.
alter table public.profiles add column if not exists email      text;
alter table public.profiles add column if not exists full_name  text;
alter table public.profiles add column if not exists role       text not null default 'user';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_check' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('admin', 'user')) not valid;
  end if;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Role checks. SECURITY DEFINER lets policies read profiles without recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

-- True only when the session has completed two-factor verification.
create or replace function public.is_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2';
$$;

create or replace function public.has_trading_access()
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.is_admin() and public.is_aal2();
$$;

revoke all on function public.is_admin()           from public, anon;
revoke all on function public.is_aal2()            from public, anon;
revoke all on function public.has_trading_access() from public, anon;
grant execute on function public.is_admin()           to authenticated;
grant execute on function public.is_aal2()            to authenticated;
grant execute on function public.has_trading_access() to authenticated;

-- A profile is created for every new sign-up. The role is ALWAYS 'user':
-- nothing a person types at sign-up can make them an administrator.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

revoke all on function public.handle_new_user()          from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Nobody can change a role through the app, not even an admin. Roles change only here, in the SQL editor.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and current_user in ('anon', 'authenticated') then
    raise exception 'Roles cannot be changed from the app.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- Profiles for users who already exist (your admin account).
insert into public.profiles (id, email, full_name, role)
select u.id, u.email, nullif(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''), 'user'
from auth.users u
on conflict (id) do nothing;

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name) on table public.profiles to authenticated;

drop policy if exists yk_profiles_select_own   on public.profiles;
drop policy if exists yk_profiles_select_admin on public.profiles;
drop policy if exists yk_profiles_update_own   on public.profiles;

-- Readable before two-factor so the login flow can show your name and role.
create policy yk_profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy yk_profiles_select_admin on public.profiles
  for select to authenticated
  using (public.is_admin());

create policy yk_profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Trading settings (balance is recorded by you, not read from a broker)
-- ---------------------------------------------------------------------
create table if not exists public.trading_settings (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  balance       numeric(18, 2) check (balance is null or balance >= 0),
  currency      text not null default 'USD' check (currency in ('USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD')),
  default_risk  numeric(6, 3) not null default 1 check (default_risk > 0 and default_risk <= 100),
  max_risk      numeric(6, 3) not null default 2 check (max_risk > 0 and max_risk <= 100),
  min_rr        numeric(6, 2) not null default 2 check (min_rr > 0),
  updated_at    timestamptz not null default now(),
  constraint trading_settings_risk_order check (default_risk <= max_risk)
);

drop trigger if exists trading_settings_set_updated_at on public.trading_settings;
create trigger trading_settings_set_updated_at
  before update on public.trading_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. Daily analysis (one row per user per trading date)
-- ---------------------------------------------------------------------
create table if not exists public.daily_analyses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trade_date  date not null,
  bias        text check (bias in ('bullish', 'bearish', 'neutral')),
  structure   text check (structure in ('uptrend', 'downtrend', 'range')),
  htf_notes   text not null default '',
  ltf_notes   text not null default '',
  news_notes  text not null default '',
  swing_high  numeric(18, 6),
  swing_low   numeric(18, 6),
  items       jsonb not null default '{}'::jsonb check (jsonb_typeof(items) = 'object'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, trade_date)
);

drop trigger if exists daily_analyses_set_updated_at on public.daily_analyses;
create trigger daily_analyses_set_updated_at
  before update on public.daily_analyses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. Setups
-- ---------------------------------------------------------------------
create table if not exists public.daily_setups (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trade_date       date not null,
  pair             text not null check (pair ~ '^[A-Z]{6}$' and substr(pair, 1, 3) <> substr(pair, 4, 3)),
  direction        text not null check (direction in ('buy', 'sell')),
  timeframe        text not null check (timeframe in ('M1','M5','M15','M30','H1','H4','D1','W1')),
  entry_price      numeric(18, 6) check (entry_price is null or entry_price > 0),
  stop_loss        numeric(18, 6) check (stop_loss is null or stop_loss > 0),
  take_profit      numeric(18, 6) check (take_profit is null or take_profit > 0),
  risk_percent     numeric(6, 3) check (risk_percent is null or (risk_percent > 0 and risk_percent <= 100)),
  risk_pips        numeric(10, 1),
  reward_pips      numeric(10, 1),
  risk_reward      numeric(8, 2),
  risk_amount      numeric(18, 2),
  position_size    numeric(12, 2),
  account_currency text check (account_currency in ('USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD')),
  conversion_rate  numeric(18, 6) check (conversion_rate is null or conversion_rate > 0),
  setup_type       text not null default '',
  conditions       text[] not null default '{}',
  checks           text[] not null default '{}',
  review           text[] not null default '{}',
  rationale        text not null default '',
  status           text not null default 'draft' check (status in ('draft', 'completed', 'confirmed')),
  confirmed_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint setup_confirmed_at_matches_status check ((status = 'confirmed') = (confirmed_at is not null)),
  -- A completed or confirmed setup must be valid, exactly as the app requires.
  constraint setup_complete_requires_valid check (
    status = 'draft' or (
      entry_price is not null and stop_loss is not null and take_profit is not null
      and risk_percent is not null
      and length(btrim(rationale)) > 0
      and (
        (direction = 'buy'  and stop_loss < entry_price and take_profit > entry_price) or
        (direction = 'sell' and stop_loss > entry_price and take_profit < entry_price)
      )
    )
  )
);

create index if not exists daily_setups_user_date_idx on public.daily_setups (user_id, trade_date);
create index if not exists daily_setups_user_status_idx on public.daily_setups (user_id, status);

drop trigger if exists daily_setups_set_updated_at on public.daily_setups;
create trigger daily_setups_set_updated_at
  before update on public.daily_setups
  for each row execute function public.set_updated_at();

-- Confirmed setups are locked; completed and confirmed setups respect your risk limit.
create or replace function public.enforce_setup_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  max_allowed numeric;
begin
  if tg_op = 'UPDATE' and old.status = 'confirmed' and new.status = 'confirmed' then
    if (to_jsonb(old) - 'updated_at') is distinct from (to_jsonb(new) - 'updated_at') then
      raise exception 'This setup is confirmed and locked. Reopen it to make changes.' using errcode = '23514';
    end if;
  end if;

  if new.status in ('completed', 'confirmed') then
    select s.max_risk into max_allowed from public.trading_settings s where s.user_id = new.user_id;
    if max_allowed is not null and new.risk_percent > max_allowed then
      raise exception 'Risk % %% is above your maximum of % %%.', new.risk_percent, max_allowed using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists daily_setups_enforce_rules on public.daily_setups;
create trigger daily_setups_enforce_rules
  before insert or update on public.daily_setups
  for each row execute function public.enforce_setup_rules();

-- ---------------------------------------------------------------------
-- 6. Attachments (files live in the private 'setup-files' bucket)
-- ---------------------------------------------------------------------
create table if not exists public.setup_attachments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  setup_id      uuid not null references public.daily_setups (id) on delete cascade,
  storage_path  text not null unique,
  file_name     text not null default 'screenshot',
  content_type  text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes    integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  created_at    timestamptz not null default now(),
  constraint attachment_path_in_own_folder check (storage_path like user_id::text || '/%')
);

create index if not exists setup_attachments_setup_idx on public.setup_attachments (setup_id);

-- ---------------------------------------------------------------------
-- 7. Version history (append-only: versions survive even if the setup is deleted)
-- ---------------------------------------------------------------------
create table if not exists public.setup_versions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  setup_id    uuid not null,
  trade_date  date not null,
  reason      text not null,
  snapshot    jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  saved_at    timestamptz not null default now()
);

create index if not exists setup_versions_setup_idx on public.setup_versions (setup_id, saved_at desc);
create index if not exists setup_versions_user_idx on public.setup_versions (user_id, saved_at desc);

-- ---------------------------------------------------------------------
-- 8. Confirmed records (the hand-off to Analysis Perfecta)
-- ---------------------------------------------------------------------
create table if not exists public.confirmed_setups (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  setup_id         uuid not null unique references public.daily_setups (id) on delete cascade,
  trade_date       date not null,
  confirmed_at     timestamptz not null default now(),
  bias             text check (bias in ('bullish', 'bearish', 'neutral')),
  snapshot         jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  analysis_status  text not null default 'pending' check (analysis_status in ('pending', 'sent', 'validated')),
  created_at       timestamptz not null default now()
);

create index if not exists confirmed_setups_user_status_idx on public.confirmed_setups (user_id, analysis_status);

-- ---------------------------------------------------------------------
-- 9. Row Level Security: owner + admin + two-factor, on every trading table
-- ---------------------------------------------------------------------
alter table public.trading_settings enable row level security;
alter table public.daily_analyses   enable row level security;
alter table public.daily_setups     enable row level security;
alter table public.setup_attachments enable row level security;
alter table public.setup_versions   enable row level security;
alter table public.confirmed_setups enable row level security;

revoke all on table public.trading_settings, public.daily_analyses, public.daily_setups,
  public.setup_attachments, public.setup_versions, public.confirmed_setups from anon, authenticated;

grant select, insert, update, delete on table public.trading_settings   to authenticated;
grant select, insert, update, delete on table public.daily_analyses     to authenticated;
grant select, insert, update, delete on table public.daily_setups       to authenticated;
grant select, insert, update, delete on table public.setup_attachments  to authenticated;
grant select, insert                 on table public.setup_versions     to authenticated;
grant select, insert, update, delete on table public.confirmed_setups   to authenticated;

drop policy if exists yk_trading_settings_all   on public.trading_settings;
drop policy if exists yk_daily_analyses_all     on public.daily_analyses;
drop policy if exists yk_daily_setups_all       on public.daily_setups;
drop policy if exists yk_setup_attachments_all  on public.setup_attachments;
drop policy if exists yk_setup_versions_select  on public.setup_versions;
drop policy if exists yk_setup_versions_insert  on public.setup_versions;
drop policy if exists yk_confirmed_setups_all   on public.confirmed_setups;

create policy yk_trading_settings_all on public.trading_settings
  for all to authenticated
  using (user_id = (select auth.uid()) and public.has_trading_access())
  with check (user_id = (select auth.uid()) and public.has_trading_access());

create policy yk_daily_analyses_all on public.daily_analyses
  for all to authenticated
  using (user_id = (select auth.uid()) and public.has_trading_access())
  with check (user_id = (select auth.uid()) and public.has_trading_access());

create policy yk_daily_setups_all on public.daily_setups
  for all to authenticated
  using (user_id = (select auth.uid()) and public.has_trading_access())
  with check (user_id = (select auth.uid()) and public.has_trading_access());

create policy yk_setup_attachments_all on public.setup_attachments
  for all to authenticated
  using (user_id = (select auth.uid()) and public.has_trading_access())
  with check (user_id = (select auth.uid()) and public.has_trading_access());

create policy yk_setup_versions_select on public.setup_versions
  for select to authenticated
  using (user_id = (select auth.uid()) and public.has_trading_access());

create policy yk_setup_versions_insert on public.setup_versions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_trading_access());

create policy yk_confirmed_setups_all on public.confirmed_setups
  for all to authenticated
  using (user_id = (select auth.uid()) and public.has_trading_access())
  with check (user_id = (select auth.uid()) and public.has_trading_access());

-- ---------------------------------------------------------------------
-- 10. Day summary (status per date, same rules as the app). Follows the caller's RLS.
-- ---------------------------------------------------------------------
create or replace view public.day_summary
with (security_invoker = true)
as
with s as (
  select user_id, trade_date,
         count(*)::int                                   as setups_total,
         (count(*) filter (where status = 'confirmed'))::int as setups_confirmed,
         (count(*) filter (where status = 'completed'))::int as setups_completed,
         (count(*) filter (where status = 'draft'))::int     as setups_draft
  from public.daily_setups
  group by user_id, trade_date
),
a as (
  select user_id, trade_date,
         (bias is not null or structure is not null
          or btrim(htf_notes) <> '' or btrim(ltf_notes) <> '' or btrim(news_notes) <> ''
          or exists (
               select 1 from jsonb_each(items) e
               where (e.value ->> 'on') = 'true' or btrim(coalesce(e.value ->> 'note', '')) <> ''
             )) as has_content
  from public.daily_analyses
)
select
  coalesce(s.user_id, a.user_id)       as user_id,
  coalesce(s.trade_date, a.trade_date) as trade_date,
  coalesce(s.setups_total, 0)          as setups_total,
  coalesce(s.setups_confirmed, 0)      as setups_confirmed,
  coalesce(s.setups_completed, 0)      as setups_completed,
  coalesce(s.setups_draft, 0)          as setups_draft,
  case
    when coalesce(s.setups_total, 0) = 0 then
      case when coalesce(a.has_content, false) then 'in-progress' else 'not-started' end
    when s.setups_confirmed = s.setups_total then 'confirmed'
    when s.setups_draft = 0 then 'completed'
    else 'in-progress'
  end as status
from s
full join a on a.user_id = s.user_id and a.trade_date = s.trade_date;

revoke all on table public.day_summary from anon, authenticated;
grant select on table public.day_summary to authenticated;

-- ---------------------------------------------------------------------
-- 11. Private storage bucket for screenshots (5 MB, images only)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('setup-files', 'setup-files', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists yk_setup_files_select on storage.objects;
drop policy if exists yk_setup_files_insert on storage.objects;
drop policy if exists yk_setup_files_update on storage.objects;
drop policy if exists yk_setup_files_delete on storage.objects;

-- Files must sit in a folder named after your own user id.
create policy yk_setup_files_select on storage.objects
  for select to authenticated
  using (bucket_id = 'setup-files' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_trading_access());

create policy yk_setup_files_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'setup-files' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_trading_access());

create policy yk_setup_files_update on storage.objects
  for update to authenticated
  using (bucket_id = 'setup-files' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_trading_access())
  with check (bucket_id = 'setup-files' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_trading_access());

create policy yk_setup_files_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'setup-files' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_trading_access());

-- ---------------------------------------------------------------------
-- 12. Promote the admin account (done here, never from the app)
-- ---------------------------------------------------------------------
update public.profiles p
set role = 'admin'
from auth.users u
where u.id = p.id
  and lower(u.email) = 'admin@yaks.com'
  and p.role <> 'admin';

commit;

-- ---------------------------------------------------------------------
-- 13. Result: every line should say what is expected.
-- ---------------------------------------------------------------------
select check_name, result from (
  select 'table ' || c.relname as check_name,
         case when c.relrowsecurity then 'OK: security on' else 'PROBLEM: security OFF' end as result
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relname in ('profiles','trading_settings','daily_analyses','daily_setups','setup_attachments','setup_versions','confirmed_setups')
  union all
  select 'admin account',
         coalesce(
           (select 'OK: admin@yaks.com is ' || p.role from public.profiles p join auth.users u on u.id = p.id where lower(u.email) = 'admin@yaks.com'),
           'PROBLEM: admin@yaks.com not found. Create that user in Authentication > Users, then run this script again.')
  union all
  select 'storage bucket',
         coalesce((select case when b.public then 'PROBLEM: bucket is public' else 'OK: private' end from storage.buckets b where b.id = 'setup-files'), 'PROBLEM: missing')
  union all
  select 'policies created', (select count(*)::text from pg_policies where schemaname in ('public', 'storage') and left(policyname, 3) = 'yk_')
) t
order by check_name;
