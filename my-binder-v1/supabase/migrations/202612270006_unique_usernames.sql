begin;

-- Enforce case-insensitive unique usernames at the database level so two
-- accounts can never claim the same name (even under simultaneous signups).
create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(btrim(username)))
  where username is not null and btrim(username) <> '';

-- Privacy-safe availability check: returns only true/false without exposing
-- other users' profile rows.
create or replace function public.is_username_available(
  candidate text,
  exclude_user uuid default null
)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.profiles p
    where lower(btrim(p.username)) = lower(btrim(candidate))
      and (exclude_user is null or p.id <> exclude_user)
  );
$$;

revoke all on function public.is_username_available(text, uuid) from public, anon;
grant execute on function public.is_username_available(text, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
