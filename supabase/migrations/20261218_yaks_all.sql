-- YAKS TRADING FLOW: complete Supabase setup (foundation + Finance/Perfecta/broker tables + Forum + keep-awake ping).
-- Safe to run more than once. Run it in Supabase > SQL Editor > New query > Run.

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
-- yk-part1-end

-- =====================================================================
-- PART 2 of 3  |  Server tables for the work already built in the app
-- (Analysis Perfecta, brokers, prop firms, pairs, Finance, preferences,
-- notifications). The app still keeps these on your device today; these
-- tables are ready for when the app is switched to sync them.
--   * Trading and money tables: only the admin, and only after two-factor.
--   * Preferences and pairs: the owner of the row, after two-factor.
--   * Brokers and banks hold a website address only. Anything that looks
--     like a password, PIN or token is refused by the database.
-- =====================================================================
begin;

create table if not exists public.user_prefs (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  prefs       jsonb not null default '{}'::jsonb check (jsonb_typeof(prefs) = 'object'),
  updated_at  timestamptz not null default now()
);

create table if not exists public.user_pairs (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  pairs       text[] not null default array['XAUUSD','EURUSD','GBPUSD','GBPJPY'] check (cardinality(pairs) <= 60),
  updated_at  timestamptz not null default now()
);

create table if not exists public.perfecta_rules (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  rules       jsonb not null default '{}'::jsonb check (jsonb_typeof(rules) = 'object'),
  updated_at  timestamptz not null default now()
);

create table if not exists public.perfecta_reports (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id           text not null check (char_length(id) between 1 and 64),
  report_date  date not null,
  pair         text not null check (pair ~ '^[A-Z]{6}$'),
  direction    text not null check (direction in ('buy', 'sell')),
  verdict      text not null,
  score        numeric(6, 2) not null check (score between 0 and 100),
  reviewed     boolean not null default false,
  data         jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  created_at   timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists perfecta_reports_date_idx on public.perfecta_reports (user_id, report_date desc);

create table if not exists public.perfecta_brokers (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  url         text not null check (url ~ '^https://' and char_length(url) <= 500),
  data        jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'
                and not (data ?| array['password', 'pin', 'secret', 'token', 'passcode'])),
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.prop_accounts (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  firm        text not null check (char_length(btrim(firm)) between 1 and 60),
  data        jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'
                and not (data ?| array['password', 'pin', 'secret', 'token', 'passcode'])),
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.finance_accounts (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  kind        text not null check (kind in ('trading', 'personal', 'business')),
  currency    text not null check (currency ~ '^[A-Z]{3}$'),
  opening     bigint not null default 0,
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.finance_txs (
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id             text not null check (char_length(id) between 1 and 64),
  tx_date        date not null,
  account_id     text not null,
  type           text not null check (type in ('deposit','withdrawal','profit','loss','fee','income','expense','transfer')),
  amount         bigint not null check (amount > 0),
  to_account_id  text not null default '',
  category       text not null default '' check (char_length(category) <= 60),
  note           text not null default '' check (char_length(note) <= 120),
  created_at     timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, account_id) references public.finance_accounts (user_id, id) on delete cascade,
  constraint finance_transfer_has_target check ((type = 'transfer') = (to_account_id <> ''))
);
create index if not exists finance_txs_account_idx on public.finance_txs (user_id, account_id, tx_date);

create table if not exists public.finance_banks (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  url         text not null check (url ~ '^https://' and char_length(url) <= 500),
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.finance_budgets (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id           text not null check (char_length(id) between 1 and 64),
  category     text not null check (char_length(btrim(category)) between 1 and 60),
  currency     text not null check (currency ~ '^[A-Z]{3}$'),
  limit_minor  bigint not null check (limit_minor > 0),
  primary key (user_id, id),
  unique (user_id, category, currency)
);

create table if not exists public.user_alerts (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null check (char_length(id) between 1 and 80),
  title       text not null check (char_length(title) between 1 and 160),
  body        text not null default '' check (char_length(body) <= 400),
  tone        text not null default 'purple' check (tone in ('red', 'purple', 'aqua', 'silver')),
  link        text not null default '' check (char_length(link) <= 200),
  created_at  timestamptz not null default now(),
  read_at     timestamptz,
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['user_prefs','user_pairs','perfecta_rules'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;

alter table public.user_prefs       enable row level security;
alter table public.user_pairs       enable row level security;
alter table public.perfecta_rules   enable row level security;
alter table public.perfecta_reports enable row level security;
alter table public.perfecta_brokers enable row level security;
alter table public.prop_accounts    enable row level security;
alter table public.finance_accounts enable row level security;
alter table public.finance_txs      enable row level security;
alter table public.finance_banks    enable row level security;
alter table public.finance_budgets  enable row level security;
alter table public.user_alerts      enable row level security;

revoke all on table public.user_prefs, public.user_pairs, public.perfecta_rules, public.perfecta_reports,
  public.perfecta_brokers, public.prop_accounts, public.finance_accounts, public.finance_txs,
  public.finance_banks, public.finance_budgets, public.user_alerts from anon, authenticated;
grant select, insert, update, delete on table public.user_prefs, public.user_pairs, public.perfecta_rules,
  public.perfecta_reports, public.perfecta_brokers, public.prop_accounts, public.finance_accounts,
  public.finance_txs, public.finance_banks, public.finance_budgets, public.user_alerts to authenticated;

do $$
declare t text;
begin
  -- preferences and pairs: the owner, after two-factor
  foreach t in array array['user_prefs','user_pairs'] loop
    execute format('drop policy if exists %I on public.%I', 'yk_' || t || '_all', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (user_id = (select auth.uid()) and public.is_aal2())
      with check (user_id = (select auth.uid()) and public.is_aal2())$p$, 'yk_' || t || '_all', t);
  end loop;
  -- trading, money and alerts: admin only, after two-factor
  foreach t in array array['perfecta_rules','perfecta_reports','perfecta_brokers','prop_accounts','finance_accounts',
                           'finance_txs','finance_banks','finance_budgets','user_alerts'] loop
    execute format('drop policy if exists %I on public.%I', 'yk_' || t || '_all', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (user_id = (select auth.uid()) and public.has_trading_access())
      with check (user_id = (select auth.uid()) and public.has_trading_access())$p$, 'yk_' || t || '_all', t);
  end loop;
end $$;

commit;
-- yk-part2a-end

-- =====================================================================
-- PART 3 of 3  |  Forum: one big channel space for your members
--   channels, direct messages, text, photos, video, voice notes, files,
--   replies, reactions, polls, events, pins, search, reports,
--   avatars and profiles, roles (owner / admin / moderator / member),
--   mute and ban, an audit trail, and unread counts.
-- Every write goes through a checked server function. The app can never
-- insert into the tables directly, and roles are never set by a member.
-- The platform owner is the profiles.role = 'admin' account (admin@yaks.com).
-- Everyone must have passed two-factor (aal2) to read or write here.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create table if not exists public.forum_profiles (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  username      text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 40),
  avatar_kind   text not null default 'emoji' check (avatar_kind in ('emoji', 'upload', 'initials')),
  avatar_value  text not null default E'\U0001F402' check (char_length(avatar_value) between 1 and 200),
  accent        text not null default '#7544A8' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  bio           text not null default '' check (char_length(bio) <= 200),
  status_text   text not null default '' check (char_length(status_text) <= 80),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.forum_staff (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  role        text not null check (role in ('admin', 'moderator')),
  granted_by  uuid references auth.users (id) on delete set null,
  granted_at  timestamptz not null default now()
);

create table if not exists public.forum_sanctions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('mute', 'ban')),
  reason      text not null default '' check (char_length(reason) <= 200),
  until       timestamptz,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  lifted_at   timestamptz
);
create index if not exists forum_sanctions_user_idx on public.forum_sanctions (user_id, kind) where lifted_at is null;

create table if not exists public.forum_channels (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name              text not null check (char_length(btrim(name)) between 1 and 50),
  topic             text not null default '' check (char_length(topic) <= 200),
  icon              text not null default E'\U0001F4AC' check (char_length(icon) between 1 and 16),
  kind              text not null check (kind in ('public', 'announcement', 'private', 'dm')),
  position          integer not null default 100,
  slowmode_seconds  integer not null default 0 check (slowmode_seconds between 0 and 3600),
  archived          boolean not null default false,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now()
);

create table if not exists public.forum_channel_members (
  channel_id  uuid not null references public.forum_channels (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  added_by    uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (channel_id, user_id)
);
create index if not exists forum_channel_members_user_idx on public.forum_channel_members (user_id);

create table if not exists public.forum_messages (
  id          uuid primary key default gen_random_uuid(),
  channel_id  uuid not null references public.forum_channels (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete set null,
  kind        text not null check (kind in ('text', 'image', 'video', 'audio', 'file', 'poll', 'event', 'system')),
  body        text not null default '' check (char_length(body) <= 4000),
  reply_to    uuid references public.forum_messages (id) on delete set null,
  mentions    uuid[] not null default '{}' check (cardinality(mentions) <= 20),
  pinned_at   timestamptz,
  pinned_by   uuid references auth.users (id) on delete set null,
  edited_at   timestamptz,
  deleted_at  timestamptz,
  deleted_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists forum_messages_channel_idx on public.forum_messages (channel_id, created_at desc);
create index if not exists forum_messages_user_idx on public.forum_messages (user_id, created_at desc);
create index if not exists forum_messages_pinned_idx on public.forum_messages (channel_id) where pinned_at is not null;

create table if not exists public.forum_attachments (
  id            uuid primary key default gen_random_uuid(),
  message_id    uuid not null references public.forum_messages (id) on delete cascade,
  storage_path  text not null unique,
  kind          text not null check (kind in ('image', 'video', 'audio', 'file')),
  mime          text not null check (char_length(mime) <= 100),
  size_bytes    integer not null check (size_bytes between 1 and 52428800),
  file_name     text not null default '' check (char_length(file_name) <= 120),
  width         integer check (width is null or width between 1 and 20000),
  height        integer check (height is null or height between 1 and 20000),
  duration_ms   integer check (duration_ms is null or duration_ms between 0 and 3600000),
  waveform      jsonb check (waveform is null or (jsonb_typeof(waveform) = 'array' and jsonb_array_length(waveform) <= 128)),
  created_at    timestamptz not null default now()
);
create index if not exists forum_attachments_message_idx on public.forum_attachments (message_id);

create table if not exists public.forum_reactions (
  message_id  uuid not null references public.forum_messages (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.forum_polls (
  message_id  uuid primary key references public.forum_messages (id) on delete cascade,
  question    text not null check (char_length(btrim(question)) between 1 and 200),
  multiple    boolean not null default false,
  closes_at   timestamptz
);
create table if not exists public.forum_poll_options (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references public.forum_polls (message_id) on delete cascade,
  label       text not null check (char_length(btrim(label)) between 1 and 80),
  position    integer not null default 0
);
create index if not exists forum_poll_options_message_idx on public.forum_poll_options (message_id, position);
create table if not exists public.forum_poll_votes (
  option_id   uuid not null references public.forum_poll_options (id) on delete cascade,
  message_id  uuid not null references public.forum_polls (message_id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (option_id, user_id)
);
create index if not exists forum_poll_votes_message_idx on public.forum_poll_votes (message_id);

create table if not exists public.forum_events (
  message_id   uuid primary key references public.forum_messages (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 100),
  description  text not null default '' check (char_length(description) <= 500),
  starts_at    timestamptz not null,
  ends_at      timestamptz,
  location     text not null default '' check (char_length(location) <= 120),
  constraint forum_event_times check (ends_at is null or ends_at >= starts_at)
);
create table if not exists public.forum_event_rsvps (
  message_id  uuid not null references public.forum_events (message_id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  status      text not null check (status in ('going', 'maybe', 'no')),
  updated_at  timestamptz not null default now(),
  primary key (message_id, user_id)
);

create table if not exists public.forum_reads (
  user_id       uuid not null references auth.users (id) on delete cascade,
  channel_id    uuid not null references public.forum_channels (id) on delete cascade,
  last_read_at  timestamptz not null default now(),
  primary key (user_id, channel_id)
);

create table if not exists public.forum_reports (
  id           uuid primary key default gen_random_uuid(),
  message_id   uuid not null references public.forum_messages (id) on delete cascade,
  reporter_id  uuid references auth.users (id) on delete set null,
  reason       text not null check (char_length(btrim(reason)) between 1 and 300),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  resolved_by  uuid references auth.users (id) on delete set null,
  unique (message_id, reporter_id)
);

create table if not exists public.forum_audit (
  id              bigint generated always as identity primary key,
  actor_id        uuid,
  action          text not null,
  target_user_id  uuid,
  target_message  uuid,
  detail          jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);

drop trigger if exists forum_profiles_set_updated_at on public.forum_profiles;
create trigger forum_profiles_set_updated_at before update on public.forum_profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. Who is who (these read the tables as the database owner, so row
--    security can call them without looping)
-- ---------------------------------------------------------------------
create or replace function public.forum_rank(p_user uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.profiles p where p.id = p_user and p.role = 'admin') then 3
    when exists (select 1 from public.forum_staff s where s.user_id = p_user and s.role = 'admin') then 2
    when exists (select 1 from public.forum_staff s where s.user_id = p_user and s.role = 'moderator') then 1
    else 0 end;
$$;

create or replace function public.forum_my_rank()
returns integer language sql stable set search_path = '' as $$
  select coalesce(public.forum_rank((select auth.uid())), 0);
$$;

create or replace function public.forum_sanctioned(p_user uuid, p_kind text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.forum_sanctions s
    where s.user_id = p_user and s.kind = p_kind and s.lifted_at is null
      and (s.until is null or s.until > now()));
$$;

create or replace function public.forum_ok()
returns boolean language sql stable set search_path = '' as $$
  select (select auth.uid()) is not null and public.is_aal2()
         and not public.forum_sanctioned((select auth.uid()), 'ban');
$$;

create or replace function public.forum_is_staff()
returns boolean language sql stable set search_path = '' as $$
  select public.forum_my_rank() >= 1;
$$;
create or replace function public.forum_is_admin()
returns boolean language sql stable set search_path = '' as $$
  select public.forum_my_rank() >= 2;
$$;

create or replace function public.forum_can_see(p_channel uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.forum_ok() and exists (
    select 1 from public.forum_channels c
    where c.id = p_channel and (
      c.kind in ('public', 'announcement')
      or exists (select 1 from public.forum_channel_members m where m.channel_id = c.id and m.user_id = (select auth.uid()))
      or (c.kind = 'private' and public.forum_is_admin())));
$$;

create or replace function public.forum_can_see_message(p_message uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.forum_messages m where m.id = p_message and public.forum_can_see(m.channel_id));
$$;

create or replace function public.forum_can_post(p_channel uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.forum_can_see(p_channel)
     and not public.forum_sanctioned((select auth.uid()), 'mute')
     and exists (
       select 1 from public.forum_channels c
       where c.id = p_channel and not c.archived
         and (c.kind <> 'announcement' or public.forum_is_staff()))
     and exists (select 1 from public.forum_profiles fp where fp.user_id = (select auth.uid()));
$$;

create or replace function public.forum_can_read_file(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.forum_ok() and exists (
    select 1 from public.forum_attachments a
    where a.storage_path = p_path and public.forum_can_see_message(a.message_id));
$$;

create or replace function public.forum_audit_add(p_action text, p_user uuid, p_message uuid, p_detail jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.forum_audit (actor_id, action, target_user_id, target_message, detail)
  values ((select auth.uid()), p_action, p_user, p_message, coalesce(p_detail, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------
-- 3. Row security: read only. All writing goes through the functions below.
-- ---------------------------------------------------------------------
alter table public.forum_profiles        enable row level security;
alter table public.forum_staff           enable row level security;
alter table public.forum_sanctions       enable row level security;
alter table public.forum_channels        enable row level security;
alter table public.forum_channel_members enable row level security;
alter table public.forum_messages        enable row level security;
alter table public.forum_attachments     enable row level security;
alter table public.forum_reactions       enable row level security;
alter table public.forum_polls           enable row level security;
alter table public.forum_poll_options    enable row level security;
alter table public.forum_poll_votes      enable row level security;
alter table public.forum_events          enable row level security;
alter table public.forum_event_rsvps     enable row level security;
alter table public.forum_reads           enable row level security;
alter table public.forum_reports         enable row level security;
alter table public.forum_audit           enable row level security;

revoke all on table public.forum_profiles, public.forum_staff, public.forum_sanctions, public.forum_channels,
  public.forum_channel_members, public.forum_messages, public.forum_attachments, public.forum_reactions,
  public.forum_polls, public.forum_poll_options, public.forum_poll_votes, public.forum_events,
  public.forum_event_rsvps, public.forum_reads, public.forum_reports, public.forum_audit from anon, authenticated;
grant select on table public.forum_profiles, public.forum_staff, public.forum_sanctions, public.forum_channels,
  public.forum_channel_members, public.forum_messages, public.forum_attachments, public.forum_reactions,
  public.forum_polls, public.forum_poll_options, public.forum_poll_votes, public.forum_events,
  public.forum_event_rsvps, public.forum_reads, public.forum_reports, public.forum_audit to authenticated;

drop policy if exists yk_forum_profiles_select on public.forum_profiles;
create policy yk_forum_profiles_select on public.forum_profiles for select to authenticated
  using (public.forum_ok() or user_id = (select auth.uid()));

drop policy if exists yk_forum_staff_select on public.forum_staff;
create policy yk_forum_staff_select on public.forum_staff for select to authenticated using (public.forum_ok());

drop policy if exists yk_forum_sanctions_select on public.forum_sanctions;
create policy yk_forum_sanctions_select on public.forum_sanctions for select to authenticated
  using (user_id = (select auth.uid()) or (public.forum_ok() and public.forum_is_staff()));

drop policy if exists yk_forum_channels_select on public.forum_channels;
create policy yk_forum_channels_select on public.forum_channels for select to authenticated
  using (public.forum_can_see(id));

drop policy if exists yk_forum_channel_members_select on public.forum_channel_members;
create policy yk_forum_channel_members_select on public.forum_channel_members for select to authenticated
  using (public.forum_ok() and (user_id = (select auth.uid()) or public.forum_can_see(channel_id)));

drop policy if exists yk_forum_messages_select on public.forum_messages;
create policy yk_forum_messages_select on public.forum_messages for select to authenticated
  using (public.forum_can_see(channel_id));

drop policy if exists yk_forum_attachments_select on public.forum_attachments;
create policy yk_forum_attachments_select on public.forum_attachments for select to authenticated
  using (public.forum_can_see_message(message_id));

drop policy if exists yk_forum_reactions_select on public.forum_reactions;
create policy yk_forum_reactions_select on public.forum_reactions for select to authenticated
  using (public.forum_can_see_message(message_id));

drop policy if exists yk_forum_polls_select on public.forum_polls;
create policy yk_forum_polls_select on public.forum_polls for select to authenticated
  using (public.forum_can_see_message(message_id));
drop policy if exists yk_forum_poll_options_select on public.forum_poll_options;
create policy yk_forum_poll_options_select on public.forum_poll_options for select to authenticated
  using (public.forum_can_see_message(message_id));
drop policy if exists yk_forum_poll_votes_select on public.forum_poll_votes;
create policy yk_forum_poll_votes_select on public.forum_poll_votes for select to authenticated
  using (public.forum_can_see_message(message_id));

drop policy if exists yk_forum_events_select on public.forum_events;
create policy yk_forum_events_select on public.forum_events for select to authenticated
  using (public.forum_can_see_message(message_id));
drop policy if exists yk_forum_event_rsvps_select on public.forum_event_rsvps;
create policy yk_forum_event_rsvps_select on public.forum_event_rsvps for select to authenticated
  using (public.forum_can_see_message(message_id));

drop policy if exists yk_forum_reads_select on public.forum_reads;
create policy yk_forum_reads_select on public.forum_reads for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists yk_forum_reports_select on public.forum_reports;
create policy yk_forum_reports_select on public.forum_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (public.forum_ok() and public.forum_is_staff()));

drop policy if exists yk_forum_audit_select on public.forum_audit;
create policy yk_forum_audit_select on public.forum_audit for select to authenticated
  using (public.forum_ok() and public.forum_is_staff());

-- ---------------------------------------------------------------------
-- 4. Message JSON (one call returns everything the screen needs)
-- ---------------------------------------------------------------------
create or replace function public.forum_message_json(m public.forum_messages)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'channel_id', m.channel_id, 'user_id', m.user_id, 'kind', m.kind,
    'body', case when m.deleted_at is null then m.body else '' end,
    'reply_to', m.reply_to,
    'reply', (select jsonb_build_object('id', r.id, 'user_id', r.user_id, 'kind', r.kind,
                'deleted', r.deleted_at is not null,
                'snippet', case when r.deleted_at is null then left(r.body, 120) else '' end)
              from public.forum_messages r where r.id = m.reply_to),
    'mentions', to_jsonb(m.mentions),
    'pinned_at', m.pinned_at, 'edited_at', m.edited_at, 'deleted_at', m.deleted_at, 'created_at', m.created_at,
    'attachments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'path', a.storage_path, 'kind', a.kind,
                  'mime', a.mime, 'size', a.size_bytes, 'name', a.file_name, 'width', a.width, 'height', a.height,
                  'duration_ms', a.duration_ms, 'waveform', a.waveform) order by a.created_at, a.id)
                from public.forum_attachments a where a.message_id = m.id), '[]'::jsonb),
    'reactions', coalesce((select jsonb_agg(q.x order by q.first_at)
                from (select r.emoji, min(r.created_at) as first_at,
                        jsonb_build_object('emoji', r.emoji, 'count', count(*),
                          'mine', coalesce(bool_or(r.user_id = (select auth.uid())), false),
                          'users', to_jsonb((array_agg(r.user_id order by r.created_at))[1:20])) as x
                      from public.forum_reactions r where r.message_id = m.id group by r.emoji) q), '[]'::jsonb),
    'poll', (select jsonb_build_object('question', p.question, 'multiple', p.multiple, 'closes_at', p.closes_at,
               'options', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label,
                    'votes', (select count(*) from public.forum_poll_votes v where v.option_id = o.id),
                    'mine', exists (select 1 from public.forum_poll_votes v where v.option_id = o.id and v.user_id = (select auth.uid())))
                    order by o.position, o.id) from public.forum_poll_options o where o.message_id = p.message_id), '[]'::jsonb),
               'voters', (select count(distinct v.user_id) from public.forum_poll_votes v where v.message_id = p.message_id))
             from public.forum_polls p where p.message_id = m.id),
    'event', (select jsonb_build_object('title', e.title, 'description', e.description, 'starts_at', e.starts_at,
               'ends_at', e.ends_at, 'location', e.location,
               'going', (select count(*) from public.forum_event_rsvps r where r.message_id = e.message_id and r.status = 'going'),
               'maybe', (select count(*) from public.forum_event_rsvps r where r.message_id = e.message_id and r.status = 'maybe'),
               'no', (select count(*) from public.forum_event_rsvps r where r.message_id = e.message_id and r.status = 'no'),
               'mine', (select r.status from public.forum_event_rsvps r where r.message_id = e.message_id and r.user_id = (select auth.uid())))
             from public.forum_events e where e.message_id = m.id)
  );
$$;

create or replace function public.forum_message_get(p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select public.forum_message_json(m) from public.forum_messages m where m.id = p_id;
$$;

create or replace function public.forum_messages_page(p_channel uuid, p_before timestamptz default null, p_limit integer default 40)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.forum_message_json(t) order by t.created_at asc, t.id asc), '[]'::jsonb)
  from (select * from public.forum_messages m
        where m.channel_id = p_channel and (p_before is null or m.created_at < p_before)
        order by m.created_at desc, m.id desc
        limit least(greatest(coalesce(p_limit, 40), 1), 100)) t;
$$;

create or replace function public.forum_pinned(p_channel uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.forum_message_json(t) order by t.pinned_at desc), '[]'::jsonb)
  from (select * from public.forum_messages m
        where m.channel_id = p_channel and m.pinned_at is not null and m.deleted_at is null
        order by m.pinned_at desc limit 20) t;
$$;

create or replace function public.forum_search(p_channel uuid, p_query text, p_limit integer default 30)
returns jsonb language plpgsql stable set search_path = '' as $$
declare q text := btrim(coalesce(p_query, ''));
begin
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return (select coalesce(jsonb_agg(public.forum_message_json(t) order by t.created_at desc), '[]'::jsonb)
          from (select * from public.forum_messages m
                where (p_channel is null or m.channel_id = p_channel) and m.deleted_at is null
                  and m.body ilike '%' || q || '%'
                order by m.created_at desc
                limit least(greatest(coalesce(p_limit, 30), 1), 60)) t);
end $$;

-- ---------------------------------------------------------------------
-- 5. Profile, people, channels
-- ---------------------------------------------------------------------
create or replace function public.forum_profile_json(fp public.forum_profiles)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('user_id', fp.user_id, 'username', fp.username, 'display_name', fp.display_name,
    'avatar_kind', fp.avatar_kind, 'avatar_value', fp.avatar_value, 'accent', fp.accent, 'bio', fp.bio,
    'status_text', fp.status_text, 'created_at', fp.created_at,
    'rank', public.forum_rank(fp.user_id),
    'muted_until', (select max(coalesce(s.until, 'infinity'::timestamptz)) from public.forum_sanctions s
                    where s.user_id = fp.user_id and s.kind = 'mute' and s.lifted_at is null and (s.until is null or s.until > now())),
    'banned', public.forum_sanctioned(fp.user_id, 'ban'));
$$;

create or replace function public.forum_ensure_profile()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  fp public.forum_profiles;
  base text; cand text; shown text; n integer := 0; em text; fn text;
begin
  if uid is null or not public.is_aal2() then raise exception 'Sign in with two-factor first.'; end if;
  if public.forum_sanctioned(uid, 'ban') then raise exception 'You are banned from the forum.'; end if;
  select * into fp from public.forum_profiles where user_id = uid;
  if found then return public.forum_profile_json(fp); end if;
  select p.email, p.full_name into em, fn from public.profiles p where p.id = uid;
  base := lower(regexp_replace(split_part(coalesce(em, 'member'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := 'member' || base; end if;
  base := left(base, 18);
  cand := base;
  while exists (select 1 from public.forum_profiles where username = cand) loop
    n := n + 1; cand := base || n::text;
  end loop;
  shown := coalesce(nullif(btrim(fn), ''), initcap(base));
  insert into public.forum_profiles (user_id, username, display_name)
  values (uid, cand, left(shown, 40)) returning * into fp;
  return public.forum_profile_json(fp);
end $$;

create or replace function public.forum_save_profile(
  p_display text, p_username text, p_avatar_kind text, p_avatar_value text,
  p_accent text, p_bio text, p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); fp public.forum_profiles;
begin
  if not public.forum_ok() then raise exception 'You cannot use the forum right now.'; end if;
  if not exists (select 1 from public.forum_profiles where user_id = uid) then perform public.forum_ensure_profile(); end if;
  if p_username !~ '^[a-z0-9_]{3,24}$' then raise exception 'Username: 3 to 24 letters, numbers or underscores (small letters).'; end if;
  if char_length(btrim(coalesce(p_display, ''))) not between 1 and 40 then raise exception 'Name must be 1 to 40 characters.'; end if;
  if p_avatar_kind not in ('emoji', 'upload', 'initials') then raise exception 'Unknown picture type.'; end if;
  if p_avatar_kind = 'upload' and p_avatar_value not like uid::text || '/%' then raise exception 'That picture is not yours.'; end if;
  if p_accent !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Colour must look like #7544A8.'; end if;
  begin
    update public.forum_profiles set display_name = btrim(p_display), username = p_username, avatar_kind = p_avatar_kind,
      avatar_value = left(p_avatar_value, 200), accent = p_accent, bio = left(coalesce(p_bio, ''), 200),
      status_text = left(coalesce(p_status, ''), 80)
    where user_id = uid returning * into fp;
  exception when unique_violation then
    raise exception 'That username is taken.';
  end;
  return public.forum_profile_json(fp);
end $$;

create or replace function public.forum_members_list()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.forum_ok()
    then coalesce((select jsonb_agg(public.forum_profile_json(fp) order by fp.display_name) from public.forum_profiles fp), '[]'::jsonb)
    else '[]'::jsonb end;
$$;

create or replace function public.forum_channels_list()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when not public.forum_ok() then '[]'::jsonb else coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'slug', c.slug, 'name', c.name, 'topic', c.topic, 'icon', c.icon, 'kind', c.kind,
      'position', c.position, 'slowmode_seconds', c.slowmode_seconds, 'archived', c.archived,
      'members', case when c.kind in ('private', 'dm')
                 then coalesce((select jsonb_agg(m.user_id) from public.forum_channel_members m where m.channel_id = c.id), '[]'::jsonb)
                 else '[]'::jsonb end,
      'unread', (select count(*) from public.forum_messages x
                 where x.channel_id = c.id and x.deleted_at is null and x.user_id is distinct from (select auth.uid())
                   and x.created_at > coalesce((select r.last_read_at from public.forum_reads r where r.user_id = (select auth.uid()) and r.channel_id = c.id),
                                                (select fp.created_at from public.forum_profiles fp where fp.user_id = (select auth.uid())), now())),
      'mention_unread', (select count(*) from public.forum_messages x
                 where x.channel_id = c.id and x.deleted_at is null and (select auth.uid()) = any (x.mentions)
                   and x.created_at > coalesce((select r.last_read_at from public.forum_reads r where r.user_id = (select auth.uid()) and r.channel_id = c.id),
                                                (select fp.created_at from public.forum_profiles fp where fp.user_id = (select auth.uid())), now())),
      'last', (select jsonb_build_object('user_id', l.user_id, 'kind', l.kind, 'snippet', left(l.body, 80), 'created_at', l.created_at)
               from public.forum_messages l where l.channel_id = c.id and l.deleted_at is null order by l.created_at desc limit 1)
    ) order by c.position, c.name)
    from public.forum_channels c where public.forum_can_see(c.id)), '[]'::jsonb) end;
$$;

create or replace function public.forum_mark_read(p_channel uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.forum_can_see(p_channel) then return; end if;
  insert into public.forum_reads (user_id, channel_id, last_read_at) values ((select auth.uid()), p_channel, now())
  on conflict (user_id, channel_id) do update set last_read_at = excluded.last_read_at;
end $$;

-- ---------------------------------------------------------------------
-- 6. Posting
-- ---------------------------------------------------------------------
create or replace function public.forum_post(
  p_channel uuid, p_kind text, p_body text, p_reply_to uuid default null,
  p_attachments jsonb default '[]'::jsonb, p_mentions uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  ch public.forum_channels;
  body text := coalesce(p_body, '');
  mid uuid;
  a jsonb;
  n integer;
  ment uuid[];
  mut timestamptz;
begin
  if not public.forum_ok() then raise exception 'You cannot use the forum right now.'; end if;
  select * into ch from public.forum_channels c where c.id = p_channel;
  if not found or not public.forum_can_see(p_channel) then raise exception 'Channel not found.'; end if;
  if public.forum_sanctioned(uid, 'mute') then
    select max(coalesce(s.until, 'infinity'::timestamptz)) into mut from public.forum_sanctions s
      where s.user_id = uid and s.kind = 'mute' and s.lifted_at is null and (s.until is null or s.until > now());
    raise exception 'You are muted%.', case when mut = 'infinity' then '' else ' until ' || to_char(mut at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC' end;
  end if;
  if ch.archived then raise exception 'This channel is archived.'; end if;
  if ch.kind = 'announcement' and not public.forum_is_staff() then raise exception 'Only admins can post in announcements.'; end if;
  if not exists (select 1 from public.forum_profiles where user_id = uid) then raise exception 'Set up your forum profile first.'; end if;
  if p_kind not in ('text', 'image', 'video', 'audio', 'file') then raise exception 'Unknown message type.'; end if;
  if char_length(body) > 4000 then raise exception 'Message is too long (4000 characters).'; end if;
  if jsonb_typeof(coalesce(p_attachments, '[]'::jsonb)) <> 'array' then raise exception 'Bad attachments.'; end if;
  n := jsonb_array_length(coalesce(p_attachments, '[]'::jsonb));
  if p_kind = 'text' and (btrim(body) = '' or n > 0) then raise exception 'Write a message first.'; end if;
  if p_kind <> 'text' and n = 0 then raise exception 'Attach a file first.'; end if;
  if n > 10 then raise exception 'At most 10 files at a time.'; end if;
  if p_kind = 'audio' and n <> 1 then raise exception 'A voice note is one recording.'; end if;
  if p_reply_to is not null and not exists (
       select 1 from public.forum_messages r where r.id = p_reply_to and r.channel_id = p_channel and r.deleted_at is null) then
    raise exception 'The message you replied to is gone.';
  end if;
  if not public.forum_is_staff() then
    if ch.slowmode_seconds > 0 and exists (select 1 from public.forum_messages x
         where x.channel_id = p_channel and x.user_id = uid and x.created_at > now() - make_interval(secs => ch.slowmode_seconds)) then
      raise exception 'Slow mode: wait % seconds between messages.', ch.slowmode_seconds;
    end if;
    if (select count(*) from public.forum_messages x where x.user_id = uid and x.created_at > now() - interval '1 minute') >= 40 then
      raise exception 'You are sending too fast. Wait a moment.';
    end if;
  end if;
  select coalesce(array_agg(fp.user_id), '{}') into ment from public.forum_profiles fp where fp.user_id = any (coalesce(p_mentions, '{}')) limit 20;

  insert into public.forum_messages (channel_id, user_id, kind, body, reply_to, mentions)
  values (p_channel, uid, p_kind, btrim(body), p_reply_to, ment) returning id into mid;

  for a in select * from jsonb_array_elements(coalesce(p_attachments, '[]'::jsonb)) loop
    if (a ->> 'path') is null or (a ->> 'path') not like uid::text || '/%' then raise exception 'File does not belong to you.'; end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'forum-media' and o.name = (a ->> 'path')) then
      raise exception 'A file did not finish uploading.';
    end if;
    insert into public.forum_attachments (message_id, storage_path, kind, mime, size_bytes, file_name, width, height, duration_ms, waveform)
    values (mid, a ->> 'path',
            case when p_kind = 'file' then 'file' else p_kind end,
            coalesce(a ->> 'mime', 'application/octet-stream'),
            (a ->> 'size')::integer,
            left(coalesce(a ->> 'name', ''), 120),
            nullif(a ->> 'width', '')::integer, nullif(a ->> 'height', '')::integer,
            nullif(a ->> 'duration_ms', '')::integer,
            case when jsonb_typeof(a -> 'waveform') = 'array' then a -> 'waveform' else null end);
  end loop;
  return public.forum_message_get(mid);
end $$;

create or replace function public.forum_edit_message(p_id uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.forum_messages;
begin
  select * into m from public.forum_messages where id = p_id;
  if not found or m.user_id is distinct from (select auth.uid()) or m.deleted_at is not null then raise exception 'You can only edit your own messages.'; end if;
  if not public.forum_can_post(m.channel_id) then raise exception 'You cannot edit here right now.'; end if;
  if m.kind in ('poll', 'event', 'system') then raise exception 'This kind of message cannot be edited.'; end if;
  if char_length(coalesce(p_body, '')) > 4000 then raise exception 'Message is too long (4000 characters).'; end if;
  if m.kind = 'text' and btrim(coalesce(p_body, '')) = '' then raise exception 'A message cannot be empty. Delete it instead.'; end if;
  update public.forum_messages set body = btrim(coalesce(p_body, '')), edited_at = now() where id = p_id;
  return public.forum_message_get(p_id);
end $$;

create or replace function public.forum_delete_message(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.forum_messages; me uuid := (select auth.uid());
begin
  select * into m from public.forum_messages where id = p_id;
  if not found or not public.forum_can_see(m.channel_id) then raise exception 'Message not found.'; end if;
  if m.deleted_at is not null then return; end if;
  if m.user_id is distinct from me then
    if not public.forum_is_staff() then raise exception 'You can only delete your own messages.'; end if;
    if m.user_id is not null and public.forum_rank(m.user_id) >= public.forum_my_rank() then raise exception 'You cannot remove an admin''s message.'; end if;
    perform public.forum_audit_add('delete_message', m.user_id, m.id, jsonb_build_object('channel', m.channel_id));
  end if;
  delete from public.forum_attachments where message_id = p_id;
  delete from public.forum_polls where message_id = p_id;
  delete from public.forum_events where message_id = p_id;
  delete from public.forum_reactions where message_id = p_id;
  update public.forum_messages set deleted_at = now(), deleted_by = me, body = '', pinned_at = null, pinned_by = null where id = p_id;
end $$;

create or replace function public.forum_toggle_reaction(p_message uuid, p_emoji text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); m public.forum_messages;
begin
  select * into m from public.forum_messages where id = p_message;
  if not found or m.deleted_at is not null or not public.forum_can_see(m.channel_id) then raise exception 'Message not found.'; end if;
  if public.forum_sanctioned(me, 'mute') then raise exception 'You are muted.'; end if;
  if char_length(coalesce(p_emoji, '')) not between 1 and 16 then raise exception 'Bad emoji.'; end if;
  if exists (select 1 from public.forum_reactions where message_id = p_message and user_id = me and emoji = p_emoji) then
    delete from public.forum_reactions where message_id = p_message and user_id = me and emoji = p_emoji;
  else
    if (select count(*) from public.forum_reactions where message_id = p_message and user_id = me) >= 6 then raise exception 'At most 6 reactions per message.'; end if;
    insert into public.forum_reactions (message_id, user_id, emoji) values (p_message, me, p_emoji);
  end if;
  return public.forum_message_get(p_message);
end $$;

create or replace function public.forum_create_poll(
  p_channel uuid, p_question text, p_options text[], p_multiple boolean default false, p_closes_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); mid uuid; o text; i integer := 0; opts text[];
begin
  if not public.forum_can_post(p_channel) then raise exception 'You cannot post here.'; end if;
  if char_length(btrim(coalesce(p_question, ''))) not between 1 and 200 then raise exception 'Write the question (up to 200 characters).'; end if;
  select coalesce(array_agg(btrim(x)), '{}') into opts from unnest(coalesce(p_options, '{}')) x where btrim(x) <> '';
  if cardinality(opts) not between 2 and 10 then raise exception 'A poll needs 2 to 10 choices.'; end if;
  if p_closes_at is not null and p_closes_at <= now() then raise exception 'The closing time must be in the future.'; end if;
  insert into public.forum_messages (channel_id, user_id, kind, body) values (p_channel, me, 'poll', btrim(p_question)) returning id into mid;
  insert into public.forum_polls (message_id, question, multiple, closes_at) values (mid, btrim(p_question), coalesce(p_multiple, false), p_closes_at);
  foreach o in array opts loop
    insert into public.forum_poll_options (message_id, label, position) values (mid, left(o, 80), i); i := i + 1;
  end loop;
  return public.forum_message_get(mid);
end $$;

create or replace function public.forum_vote(p_message uuid, p_option uuid, p_on boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); p public.forum_polls;
begin
  select * into p from public.forum_polls where message_id = p_message;
  if not found or not public.forum_can_see_message(p_message) then raise exception 'Poll not found.'; end if;
  if public.forum_sanctioned(me, 'mute') then raise exception 'You are muted.'; end if;
  if p.closes_at is not null and p.closes_at <= now() then raise exception 'This poll is closed.'; end if;
  if not exists (select 1 from public.forum_poll_options where id = p_option and message_id = p_message) then raise exception 'Choice not found.'; end if;
  if p_on then
    if not p.multiple then delete from public.forum_poll_votes where message_id = p_message and user_id = me and option_id <> p_option; end if;
    insert into public.forum_poll_votes (option_id, message_id, user_id) values (p_option, p_message, me) on conflict do nothing;
  else
    delete from public.forum_poll_votes where option_id = p_option and user_id = me;
  end if;
  return public.forum_message_get(p_message);
end $$;

create or replace function public.forum_create_event(
  p_channel uuid, p_title text, p_description text, p_starts timestamptz, p_ends timestamptz, p_location text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare mid uuid;
begin
  if not public.forum_can_post(p_channel) then raise exception 'You cannot post here.'; end if;
  if not public.forum_is_staff() then raise exception 'Only admins and moderators can create events.'; end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 100 then raise exception 'Give the event a title.'; end if;
  if p_starts is null then raise exception 'Choose when it starts.'; end if;
  if p_ends is not null and p_ends < p_starts then raise exception 'The end cannot be before the start.'; end if;
  insert into public.forum_messages (channel_id, user_id, kind, body) values (p_channel, (select auth.uid()), 'event', btrim(p_title)) returning id into mid;
  insert into public.forum_events (message_id, title, description, starts_at, ends_at, location)
  values (mid, btrim(p_title), left(coalesce(p_description, ''), 500), p_starts, p_ends, left(coalesce(p_location, ''), 120));
  return public.forum_message_get(mid);
end $$;

create or replace function public.forum_rsvp(p_message uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if not exists (select 1 from public.forum_events where message_id = p_message) or not public.forum_can_see_message(p_message) then raise exception 'Event not found.'; end if;
  if p_status is null then
    delete from public.forum_event_rsvps where message_id = p_message and user_id = me;
  else
    if p_status not in ('going', 'maybe', 'no') then raise exception 'Choose going, maybe or no.'; end if;
    insert into public.forum_event_rsvps (message_id, user_id, status) values (p_message, me, p_status)
    on conflict (message_id, user_id) do update set status = excluded.status, updated_at = now();
  end if;
  return public.forum_message_get(p_message);
end $$;

create or replace function public.forum_pin(p_message uuid, p_pinned boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.forum_messages;
begin
  select * into m from public.forum_messages where id = p_message;
  if not found or not public.forum_can_see(m.channel_id) then raise exception 'Message not found.'; end if;
  if not public.forum_is_staff() then raise exception 'Only admins and moderators can pin.'; end if;
  if m.deleted_at is not null then raise exception 'That message was deleted.'; end if;
  if p_pinned and (select count(*) from public.forum_messages where channel_id = m.channel_id and pinned_at is not null) >= 20 then
    raise exception 'A channel can have at most 20 pinned messages.';
  end if;
  update public.forum_messages set pinned_at = case when p_pinned then now() else null end,
    pinned_by = case when p_pinned then (select auth.uid()) else null end where id = p_message;
  perform public.forum_audit_add(case when p_pinned then 'pin' else 'unpin' end, m.user_id, m.id, '{}'::jsonb);
  return public.forum_message_get(p_message);
end $$;

create or replace function public.forum_report(p_message uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.forum_can_see_message(p_message) then raise exception 'Message not found.'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 1 and 300 then raise exception 'Say what is wrong (up to 300 characters).'; end if;
  insert into public.forum_reports (message_id, reporter_id, reason) values (p_message, (select auth.uid()), btrim(p_reason))
  on conflict (message_id, reporter_id) do nothing;
end $$;

create or replace function public.forum_reports_list()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.forum_ok() and public.forum_is_staff()) then raise exception 'Staff only.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'created_at', r.created_at,
      'reporter_id', r.reporter_id, 'message', public.forum_message_json(m)) order by r.created_at desc)
    from public.forum_reports r join public.forum_messages m on m.id = r.message_id where r.resolved_at is null), '[]'::jsonb);
end $$;

create or replace function public.forum_resolve_report(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.forum_ok() and public.forum_is_staff()) then raise exception 'Staff only.'; end if;
  update public.forum_reports set resolved_at = now(), resolved_by = (select auth.uid()) where id = p_id and resolved_at is null;
  perform public.forum_audit_add('resolve_report', null, null, jsonb_build_object('report', p_id));
end $$;

-- ---------------------------------------------------------------------
-- 7. Admin powers (all rules enforced here, never in the app)
-- ---------------------------------------------------------------------
create or replace function public.forum_set_role(p_target uuid, p_role text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); my integer := public.forum_my_rank(); tr integer := public.forum_rank(p_target); fp public.forum_profiles;
begin
  if not public.forum_ok() or my < 2 then raise exception 'Only admins can change roles.'; end if;
  if p_target = me then raise exception 'You cannot change your own role.'; end if;
  if p_role not in ('admin', 'moderator', 'member') then raise exception 'Role must be admin, moderator or member.'; end if;
  select * into fp from public.forum_profiles where user_id = p_target;
  if not found then raise exception 'That person has not opened the forum yet.'; end if;
  if tr >= 3 then raise exception 'The owner''s role cannot be changed.'; end if;
  if (p_role = 'admin' or tr = 2) and my < 3 then raise exception 'Only the owner can add or remove an admin.'; end if;
  if p_role = 'member' then
    delete from public.forum_staff where user_id = p_target;
  else
    insert into public.forum_staff (user_id, role, granted_by) values (p_target, p_role, me)
    on conflict (user_id) do update set role = excluded.role, granted_by = excluded.granted_by, granted_at = now();
  end if;
  perform public.forum_audit_add('set_role', p_target, null, jsonb_build_object('role', p_role));
  return public.forum_profile_json(fp);
end $$;

create or replace function public.forum_sanction(p_target uuid, p_kind text, p_minutes integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); fp public.forum_profiles; until_ts timestamptz;
begin
  if not public.forum_ok() or public.forum_my_rank() < 1 then raise exception 'Staff only.'; end if;
  if p_kind not in ('mute', 'ban') then raise exception 'Choose mute or ban.'; end if;
  if p_target = me then raise exception 'You cannot sanction yourself.'; end if;
  if public.forum_rank(p_target) >= public.forum_my_rank() then raise exception 'You cannot act against someone of equal or higher rank.'; end if;
  select * into fp from public.forum_profiles where user_id = p_target;
  if not found then raise exception 'Member not found.'; end if;
  if p_minutes is not null and p_minutes not between 1 and 525600 then raise exception 'Duration must be between 1 minute and 1 year.'; end if;
  until_ts := case when p_minutes is null then null else now() + make_interval(mins => p_minutes) end;
  update public.forum_sanctions set lifted_at = now() where user_id = p_target and kind = p_kind and lifted_at is null;
  insert into public.forum_sanctions (user_id, kind, reason, until, created_by) values (p_target, p_kind, left(coalesce(p_reason, ''), 200), until_ts, me);
  perform public.forum_audit_add(p_kind, p_target, null, jsonb_build_object('minutes', p_minutes, 'reason', left(coalesce(p_reason, ''), 200)));
  return public.forum_profile_json(fp);
end $$;

create or replace function public.forum_lift_sanction(p_target uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare fp public.forum_profiles;
begin
  if not public.forum_ok() or public.forum_my_rank() < 1 then raise exception 'Staff only.'; end if;
  if public.forum_rank(p_target) >= public.forum_my_rank() then raise exception 'You cannot act against someone of equal or higher rank.'; end if;
  update public.forum_sanctions set lifted_at = now() where user_id = p_target and kind = p_kind and lifted_at is null;
  perform public.forum_audit_add('lift_' || p_kind, p_target, null, '{}'::jsonb);
  select * into fp from public.forum_profiles where user_id = p_target;
  return public.forum_profile_json(fp);
end $$;

create or replace function public.forum_channel_json(c public.forum_channels)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'slug', c.slug, 'name', c.name, 'topic', c.topic, 'icon', c.icon, 'kind', c.kind,
    'position', c.position, 'slowmode_seconds', c.slowmode_seconds, 'archived', c.archived,
    'members', case when c.kind in ('private', 'dm')
       then coalesce((select jsonb_agg(m.user_id) from public.forum_channel_members m where m.channel_id = c.id), '[]'::jsonb) else '[]'::jsonb end,
    'unread', 0, 'mention_unread', 0, 'last', null);
$$;

create or replace function public.forum_create_channel(
  p_name text, p_topic text, p_icon text, p_kind text, p_slowmode integer, p_members uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); ch public.forum_channels; base text; cand text; n integer := 0; u uuid;
begin
  if not public.forum_ok() or public.forum_my_rank() < 2 then raise exception 'Only admins can create channels.'; end if;
  if p_kind not in ('public', 'announcement', 'private') then raise exception 'Channel type must be public, announcement or private.'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 50 then raise exception 'Name must be 1 to 50 characters.'; end if;
  if (select count(*) from public.forum_channels where kind <> 'dm') >= 100 then raise exception 'That is the most channels allowed (100).'; end if;
  base := regexp_replace(lower(btrim(p_name)), '[^a-z0-9]+', '-', 'g');
  base := trim(both '-' from left(base, 30));
  if char_length(base) < 2 then base := 'channel'; end if;
  cand := base;
  while exists (select 1 from public.forum_channels where slug = cand) loop n := n + 1; cand := base || '-' || n::text; end loop;
  insert into public.forum_channels (slug, name, topic, icon, kind, slowmode_seconds, created_by, position)
  values (cand, btrim(p_name), left(coalesce(p_topic, ''), 200), coalesce(nullif(left(p_icon, 16), ''), E'\U0001F4AC'), p_kind,
          least(greatest(coalesce(p_slowmode, 0), 0), 3600), me,
          coalesce((select max(position) from public.forum_channels where kind <> 'dm'), 0) + 10)
  returning * into ch;
  if p_kind = 'private' then
    insert into public.forum_channel_members (channel_id, user_id, added_by) values (ch.id, me, me) on conflict do nothing;
    foreach u in array coalesce(p_members, '{}') loop
      if exists (select 1 from public.forum_profiles where user_id = u) then
        insert into public.forum_channel_members (channel_id, user_id, added_by) values (ch.id, u, me) on conflict do nothing;
      end if;
    end loop;
  end if;
  perform public.forum_audit_add('create_channel', null, null, jsonb_build_object('channel', ch.id, 'name', ch.name));
  return public.forum_channel_json(ch);
end $$;

create or replace function public.forum_update_channel(
  p_id uuid, p_name text, p_topic text, p_icon text, p_slowmode integer, p_archived boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare ch public.forum_channels;
begin
  if not public.forum_ok() or public.forum_my_rank() < 2 then raise exception 'Only admins can edit channels.'; end if;
  select * into ch from public.forum_channels where id = p_id;
  if not found or ch.kind = 'dm' then raise exception 'Channel not found.'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 50 then raise exception 'Name must be 1 to 50 characters.'; end if;
  update public.forum_channels set name = btrim(p_name), topic = left(coalesce(p_topic, ''), 200),
    icon = coalesce(nullif(left(p_icon, 16), ''), icon), slowmode_seconds = least(greatest(coalesce(p_slowmode, 0), 0), 3600),
    archived = coalesce(p_archived, false)
  where id = p_id returning * into ch;
  perform public.forum_audit_add('update_channel', null, null, jsonb_build_object('channel', p_id));
  return public.forum_channel_json(ch);
end $$;

create or replace function public.forum_channel_member(p_channel uuid, p_user uuid, p_add boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare ch public.forum_channels;
begin
  if not public.forum_ok() or public.forum_my_rank() < 2 then raise exception 'Only admins can change who is in a private channel.'; end if;
  select * into ch from public.forum_channels where id = p_channel;
  if not found or ch.kind <> 'private' then raise exception 'That is not a private channel.'; end if;
  if p_add then
    if not exists (select 1 from public.forum_profiles where user_id = p_user) then raise exception 'That person has not opened the forum yet.'; end if;
    insert into public.forum_channel_members (channel_id, user_id, added_by) values (p_channel, p_user, (select auth.uid())) on conflict do nothing;
  else
    delete from public.forum_channel_members where channel_id = p_channel and user_id = p_user;
  end if;
end $$;

create or replace function public.forum_open_dm(p_other uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); ch public.forum_channels; v_slug text; a uuid; b uuid;
begin
  if not public.forum_ok() then raise exception 'You cannot use the forum right now.'; end if;
  if p_other is null or p_other = me then raise exception 'Choose someone else.'; end if;
  if not exists (select 1 from public.forum_profiles where user_id = p_other) or public.forum_sanctioned(p_other, 'ban') then raise exception 'That person is not available.'; end if;
  a := least(me, p_other); b := greatest(me, p_other);
  v_slug := 'dm-' || substr(md5(a::text || b::text), 1, 20);
  select * into ch from public.forum_channels where forum_channels.slug = v_slug;
  if not found then
    insert into public.forum_channels (slug, name, kind, icon, created_by, position) values (v_slug, 'Direct message', 'dm', E'\U0001F4AC', me, 1000) returning * into ch;
    insert into public.forum_channel_members (channel_id, user_id, added_by) values (ch.id, me, me), (ch.id, p_other, me);
  end if;
  return public.forum_channel_json(ch);
end $$;

create or replace function public.forum_audit_list(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.forum_ok() and public.forum_is_staff()) then raise exception 'Staff only.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'actor_id', a.actor_id, 'action', a.action,
      'target_user_id', a.target_user_id, 'target_message', a.target_message, 'detail', a.detail, 'created_at', a.created_at) order by a.id desc)
    from (select * from public.forum_audit order by id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) a), '[]'::jsonb);
end $$;

-- Only signed-in users may call any forum function.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'forum\_%' loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 8. Starter channels (structure only, no messages)
-- ---------------------------------------------------------------------
insert into public.forum_channels (slug, name, topic, icon, kind, position) values
  ('announcements', 'Announcements', 'Official news from the admins', E'\U0001F4E3', 'announcement', 10),
  ('general',       'General',       'Talk about anything trading',   E'\U0001F4AC', 'public', 20),
  ('trade-ideas',   'Trade ideas',   'Share charts and setups',       E'\U0001F4C8', 'public', 30),
  ('questions',     'Questions',     'Ask and help each other',       E'\U0001F64B', 'public', 40),
  ('off-topic',     'Off topic',     'Everything else',               E'\u2615',     'public', 50)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- 9. Storage: photos, video, voice and files (private) and avatars (public)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('forum-media', 'forum-media', false, 52428800, array[
     'image/jpeg','image/png','image/webp','image/gif',
     'video/mp4','video/webm','video/quicktime',
     'audio/webm','audio/ogg','audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-m4a',
     'application/pdf','text/plain','text/csv','application/zip',
     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
  ('forum-avatars', 'forum-avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists yk_forum_media_select on storage.objects;
drop policy if exists yk_forum_media_insert on storage.objects;
drop policy if exists yk_forum_avatars_insert on storage.objects;
drop policy if exists yk_forum_avatars_update on storage.objects;
drop policy if exists yk_forum_avatars_delete on storage.objects;

create policy yk_forum_media_select on storage.objects for select to authenticated
  using (bucket_id = 'forum-media' and (public.forum_can_read_file(name) or (storage.foldername(name))[1] = (select auth.uid())::text));
create policy yk_forum_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'forum-media' and (storage.foldername(name))[1] = (select auth.uid())::text
              and public.forum_ok() and not public.forum_sanctioned((select auth.uid()), 'mute'));
create policy yk_forum_avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'forum-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and public.forum_ok());
create policy yk_forum_avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'forum-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'forum-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy yk_forum_avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'forum-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- 10. Live updates
-- ---------------------------------------------------------------------
alter table public.forum_reactions   replica identity full;
alter table public.forum_poll_votes  replica identity full;
alter table public.forum_event_rsvps replica identity full;
alter table public.forum_attachments replica identity full;

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['forum_messages','forum_attachments','forum_reactions','forum_poll_votes',
                             'forum_event_rsvps','forum_channels','forum_profiles','forum_staff','forum_sanctions'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;

commit;
-- yk-part3-end

-- ============================================================
-- PART 4 of 4  |  Keep-awake ping
-- A free Supabase project is paused after a week without activity.
-- The GitHub "Keep Supabase awake" workflow calls this tiny function
-- every two days. It returns only the server time and touches no data.
-- ============================================================
begin;

create or replace function public.yaks_ping()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now(); $$;

revoke all on function public.yaks_ping() from public;
grant execute on function public.yaks_ping() to anon, authenticated;

commit;

-- ============================================================
-- Final check (read-only). Every row should say OK.
-- ============================================================
select 'RLS on every app table' as check,
       case when count(*) = 0 then 'OK' else 'MISSING on: ' || string_agg(tablename, ', ') end as result
  from pg_tables t where schemaname = 'public'
   and (tablename like 'forum\_%' or tablename in ('profiles','user_prefs','user_pairs','perfecta_rules','perfecta_reports','perfecta_brokers','prop_accounts','finance_accounts','finance_txs','finance_banks','finance_budgets','user_alerts'))
   and not rowsecurity
union all
select 'Admin account promoted (admin@yaks.com)',
       case when exists (select 1 from public.profiles p join auth.users u on u.id = p.id where lower(u.email) = 'admin@yaks.com' and p.role = 'admin') then 'OK' else 'NOT YET: create the user admin@yaks.com in Authentication > Users, then run this file again' end
union all
select 'Forum storage buckets',
       case when (select count(*) from storage.buckets where id in ('forum-media','forum-avatars')) = 2 then 'OK' else 'MISSING' end
union all
select 'Forum channels seeded',
       case when (select count(*) from public.forum_channels) >= 5 then 'OK' else 'MISSING' end
union all
select 'Realtime enabled for forum messages',
       case when exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'forum_messages') then 'OK' else 'MISSING' end
union all
select 'Anonymous users cannot call forum functions',
       case when not exists (select 1 from information_schema.routine_privileges where routine_schema = 'public' and routine_name like 'forum\_%' and grantee in ('anon','PUBLIC')) then 'OK' else 'EXPOSED' end;

select 'Keep-awake ping works' as check, case when public.yaks_ping() is not null then 'OK' else 'MISSING' end as result;
