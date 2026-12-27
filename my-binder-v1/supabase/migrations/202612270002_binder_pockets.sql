alter table public.binder_settings
  add column if not exists binder_pockets jsonb;
