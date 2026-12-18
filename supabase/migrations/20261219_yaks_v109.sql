-- Yaks Trading Flow: Version 1.0.9 (Last Option usage limit + Apps hub)
-- Safe to run more than once. Run it in the Supabase SQL Editor AFTER yaks-supabase-all.sql.
begin;

-- ---------- Last Option: a daily limit so one bad day cannot run up a bill ----------
create table if not exists public.last_option_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null default ((now() at time zone 'utc')::date),
  used    int  not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.last_option_usage enable row level security;
revoke all on table public.last_option_usage from anon, authenticated;

create or replace function public.last_option_take(p_limit int default 10)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d   date := (now() at time zone 'utc')::date;
  n   int;
  lim int := greatest(1, least(coalesce(p_limit, 10), 50));
begin
  if uid is null or not public.has_trading_access() then
    return jsonb_build_object('ok', false, 'reason', 'not-allowed');
  end if;
  insert into public.last_option_usage (user_id, day, used) values (uid, d, 0)
    on conflict (user_id, day) do nothing;
  update public.last_option_usage set used = used + 1
    where user_id = uid and day = d and used < lim
    returning used into n;
  if n is null then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;
  return jsonb_build_object('ok', true, 'left', lim - n);
end;
$$;

create or replace function public.last_option_refund()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.last_option_usage set used = greatest(used - 1, 0)
  where user_id = (select auth.uid()) and day = (now() at time zone 'utc')::date and public.has_trading_access();
$$;

revoke all on function public.last_option_take(int) from public, anon;
revoke all on function public.last_option_refund() from public, anon;
grant execute on function public.last_option_take(int) to authenticated;
grant execute on function public.last_option_refund() to authenticated;

-- ---------- Apps hub: your apps and their websites, the same on every device ----------
-- Only a name, a website address and an Android package name are stored. Never passwords or PINs.
create table if not exists public.user_apps (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null check (char_length(id) between 1 and 40),
  name       text not null check (char_length(name) between 1 and 60),
  url        text not null default '' check (char_length(url) <= 300 and (url = '' or url ~ '^https://')),
  package    text not null default '' check (char_length(package) <= 150),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.user_apps enable row level security;
revoke all on table public.user_apps from anon, authenticated;
grant select, insert, update, delete on table public.user_apps to authenticated;
drop policy if exists yk_user_apps_all on public.user_apps;
create policy yk_user_apps_all on public.user_apps for all to authenticated
  using (user_id = (select auth.uid()) and public.has_trading_access())
  with check (user_id = (select auth.uid()) and public.has_trading_access());

commit;
