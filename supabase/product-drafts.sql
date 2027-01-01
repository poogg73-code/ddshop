-- Apply once in Supabase SQL Editor before enabling OpenBot draft intake.
-- Draft is intentionally excluded from the existing public products policy.
alter type public.product_status add value if not exists 'draft';

alter table public.products
  add column if not exists source_ingestion_key text,
  add column if not exists draft_review_notes text[] not null default '{}';

create unique index if not exists products_source_ingestion_key_uidx
  on public.products (source_ingestion_key)
  where source_ingestion_key is not null;

create table if not exists public.product_ingestion_events (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  ingestion_key text not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('draft_created', 'published')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (ingestion_key, action)
);

alter table public.product_ingestion_events enable row level security;
drop policy if exists product_ingestion_events_staff_read on public.product_ingestion_events;
create policy product_ingestion_events_staff_read on public.product_ingestion_events
  for select to authenticated using ((select public.is_staff_or_admin()));
drop policy if exists product_ingestion_events_staff_insert on public.product_ingestion_events;
create policy product_ingestion_events_staff_insert on public.product_ingestion_events
  for insert to authenticated with check (
    (select public.is_staff_or_admin()) and actor_id = (select auth.uid())
  );
grant select, insert on public.product_ingestion_events to authenticated;
