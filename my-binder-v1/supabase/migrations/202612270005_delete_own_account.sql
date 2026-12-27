begin;
create or replace function public.delete_my_beacon_account(confirmation text, expected_user uuid)
returns void language plpgsql security definer set search_path = ''
as $delete$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null or owner_id is distinct from expected_user or confirmation is distinct from 'DELETE' then
    raise exception 'Account deletion requires confirmation.';
  end if;
  if not exists (
    select 1 from auth.sessions s
    where s.id = (auth.jwt()->>'session_id')::uuid
      and s.user_id = owner_id
      and s.created_at >= now() - interval '10 minutes'
  ) then
    raise exception 'Sign out and sign back in before deleting your account.';
  end if;
  delete from public.store_events where store_id = owner_id;
  delete from public.feedback where user_id = owner_id;
  delete from public.user_preferences where user_id = owner_id;
  delete from public.binder_settings where user_id = owner_id;
  delete from public.cards where user_id = owner_id;
  delete from public.profiles where id = owner_id;
  delete from auth.users where id = owner_id;
  if not found then raise exception 'Account no longer exists.'; end if;
end;
$delete$;
revoke all on function public.delete_my_beacon_account(text, uuid) from public, anon;
grant execute on function public.delete_my_beacon_account(text, uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
