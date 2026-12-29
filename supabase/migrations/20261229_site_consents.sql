-- Yaks Trading Flow: record of website visitors accepting or rejecting storage.
-- Adds one new table and one function. It changes nothing that already exists. Safe to run again.
create table if not exists public.site_consents (
  visitor    uuid primary key,
  choice     text not null check (choice in ('accepted', 'rejected')),
  version    int  not null check (version between 1 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists site_consents_recent on public.site_consents (updated_at desc);
alter table public.site_consents enable row level security;
revoke all on public.site_consents from anon, authenticated;
grant select, delete on public.site_consents to authenticated;
drop policy if exists site_consents_read on public.site_consents;
create policy site_consents_read on public.site_consents for select to authenticated using (public.is_maintainer());
drop policy if exists site_consents_del on public.site_consents;
create policy site_consents_del on public.site_consents for delete to authenticated using (public.is_maintainer());

-- Visitors cannot read or write the table. They can only record their own answer through this function.
create or replace function public.site_consent_set(p_visitor uuid, p_choice text, p_version int)
returns void language sql security definer set search_path = '' as $$
  insert into public.site_consents (visitor, choice, version) values (p_visitor, p_choice, p_version)
  on conflict (visitor) do update set choice = excluded.choice, version = excluded.version, updated_at = now();
$$;
revoke all on function public.site_consent_set(uuid, text, int) from public;
grant execute on function public.site_consent_set(uuid, text, int) to anon, authenticated;
