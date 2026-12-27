begin;
alter table public.store_events enable row level security;
alter table public.store_events alter column is_public set default false;

-- Keep existing owner policies. Restrictive checks also apply to any
-- other permissive policies on this table.
drop policy if exists event_owner_read on public.store_events;
create policy event_owner_read on public.store_events for select to authenticated
using (store_id = (select auth.uid()));

drop policy if exists event_guard_select on public.store_events;
create policy event_guard_select on public.store_events as restrictive
for select to public
using ((select auth.uid()) is not null and (is_public is true or (store_id = (select auth.uid()) and exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.account_type = 'Store'
))));

drop policy if exists event_guard_insert on public.store_events;
create policy event_guard_insert on public.store_events as restrictive
for insert to public
with check (store_id = (select auth.uid()) and exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.account_type = 'Store'
));

drop policy if exists event_guard_update on public.store_events;
create policy event_guard_update on public.store_events as restrictive
for update to public
using (store_id = (select auth.uid()) and exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.account_type = 'Store'
))
with check (store_id = (select auth.uid()) and exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.account_type = 'Store'
));

drop policy if exists event_guard_delete on public.store_events;
create policy event_guard_delete on public.store_events as restrictive
for delete to public
using (store_id = (select auth.uid()) and exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.account_type = 'Store'
));
commit;

