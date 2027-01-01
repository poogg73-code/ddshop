-- Apply after product-drafts.sql. OpenBot credentials are one-way hashes only.
create table if not exists public.openbot_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  min_images smallint not null default 2 check (min_images between 1 and 8),
  max_images smallint not null default 8 check (max_images between 1 and 8),
  require_price_source boolean not null default true,
  watch_folder text not null default '01_INBOX',
  review_folder text not null default '03_NEEDS_REVIEW',
  completed_folder text not null default '02_DRAFT_CREATED',
  schedule_local text not null default '08:30',
  timezone text not null default 'Asia/Bangkok',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint openbot_image_range_valid check (min_images <= max_images)
);
insert into public.openbot_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.openbot_pairings (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz
);

create table if not exists public.openbot_ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  pairing_id uuid references public.openbot_pairings(id) on delete set null,
  ingestion_key text,
  sku text,
  status text not null check (status in ('created', 'duplicate', 'rejected', 'failed')),
  product_id uuid references public.products(id) on delete set null,
  message text,
  created_at timestamptz not null default now()
);
create index if not exists openbot_runs_created_idx on public.openbot_ingestion_runs (created_at desc);
create index if not exists openbot_pairings_active_idx on public.openbot_pairings (expires_at) where revoked_at is null;

alter table public.openbot_settings enable row level security;
alter table public.openbot_pairings enable row level security;
alter table public.openbot_ingestion_runs enable row level security;

drop policy if exists openbot_settings_admin_read on public.openbot_settings;
create policy openbot_settings_admin_read on public.openbot_settings for select to authenticated
  using ((select public.is_admin()));
drop policy if exists openbot_settings_admin_write on public.openbot_settings;
create policy openbot_settings_admin_write on public.openbot_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists openbot_pairings_admin_read on public.openbot_pairings;
create policy openbot_pairings_admin_read on public.openbot_pairings for select to authenticated
  using ((select public.is_admin()));
drop policy if exists openbot_pairings_admin_insert on public.openbot_pairings;
create policy openbot_pairings_admin_insert on public.openbot_pairings for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()));
drop policy if exists openbot_pairings_admin_update on public.openbot_pairings;
create policy openbot_pairings_admin_update on public.openbot_pairings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists openbot_runs_admin_read on public.openbot_ingestion_runs;
create policy openbot_runs_admin_read on public.openbot_ingestion_runs for select to authenticated
  using ((select public.is_admin()));

grant select, insert, update on public.openbot_settings to authenticated;
grant select, insert, update on public.openbot_pairings to authenticated;
grant select on public.openbot_ingestion_runs to authenticated;
