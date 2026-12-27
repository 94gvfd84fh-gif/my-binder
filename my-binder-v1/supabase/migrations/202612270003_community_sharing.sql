begin;
alter table public.profiles
  add column if not exists community_visible boolean not null default false,
  add column if not exists shared_binders text[] not null default '{}';

-- Deliberately owner-read projections. Never grant access to the underlying
-- private rows. Only signed-in members see explicitly published fields.
create or replace view public.community_profiles with (security_barrier=true) as
select p.id, p.username, p.account_type, p.favorite_tcg, p.favorite_set,
       p.location, p.collector_since, p.bio, p.avatar, p.profile_theme,
       p.profile_accent_color, p.profile_banner, p.profile_layout,
       p.profile_tagline, p.updated_at
from public.profiles p
where p.community_visible and auth.uid() is not null;

create or replace view public.community_binder_cards with (security_barrier=true) as
select p.id as profile_id, shared.name as binder_name,
       b.binder_visibility::jsonb ->> shared.name as visibility,
       c.id as card_id, c.name, c.set_name, c.card_number, c.image
from public.profiles p
join public.binder_settings b on b.user_id = p.id
cross join lateral unnest(p.shared_binders) as shared(name)
left join public.cards c on c.user_id = p.id and
  case when shared.name in ('Main Collection','Wishlist','Graded Collection')
    then shared.name = case when c.status = 'Wishlist' then 'Wishlist'
      else coalesce(nullif(c.primary_binder,''),'Main Collection') end
    else (to_jsonb(c.extra_binders) ? shared.name
       or (shared.name = 'Trade Binder' and c.status = 'For Trade'))
  end
where p.community_visible and auth.uid() is not null
  and to_jsonb(b.binders) ? shared.name
  and (b.binder_visibility::jsonb ->> shared.name) in ('Public','Trade Visible');

revoke all on public.community_profiles, public.community_binder_cards from public, anon, authenticated;
grant select on public.community_profiles, public.community_binder_cards to authenticated;
-- Remove consent on rename, deletion or a switch to private.
create or replace function public.prune_shared_binders() returns trigger
language plpgsql security invoker set search_path = '' as $prune$
begin
  update public.profiles p set shared_binders = array(
    select n from unnest(p.shared_binders) as names(n)
    where to_jsonb(new.binders) ? n
      and (new.binder_visibility::jsonb ->> n) in ('Public','Trade Visible')
  ) where p.id = new.user_id and exists (
    select 1 from unnest(p.shared_binders) as names(n)
    where not coalesce(to_jsonb(new.binders) ? n, false)
       or coalesce(new.binder_visibility::jsonb ->> n,'Private') not in ('Public','Trade Visible')
  );
  return new;
end; $prune$;
drop trigger if exists prune_shared_binders on public.binder_settings;
create trigger prune_shared_binders after update of binders, binder_visibility
on public.binder_settings for each row execute function public.prune_shared_binders();
notify pgrst, 'reload schema';
commit;

