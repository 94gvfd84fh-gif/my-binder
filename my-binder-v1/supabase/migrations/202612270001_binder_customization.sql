-- NULL identifies existing accounts whose browser customization needs migration.
-- Application saves explicit objects after migration; do not backfill with {}.
alter table public.binder_settings
  add column if not exists binder_colors jsonb,
  add column if not exists binder_covers jsonb;
