-- DD SHOP schema for Supabase (PostgreSQL)
create extension if not exists pgcrypto with schema extensions;

create type public.user_role as enum ('customer', 'staff', 'admin');
create type public.product_style as enum ('korean', 'japanese', 'chinese');
create type public.product_category as enum ('dress', 'top', 'skirt', 'pants', 'outerwear');
create type public.product_size_label as enum ('F', 'S', 'M', 'L', 'XL');
create type public.product_status as enum ('draft', 'available', 'reserved', 'sold');
create type public.shipping_type as enum ('standard_ship', 'hold_for_merge');
create type public.payment_status as enum ('pending', 'verifying', 'paid', 'expired', 'cancelled');
create type public.fulfillment_status as enum ('unfulfilled', 'packed', 'shipped');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  role public.user_role not null default 'customer',
  is_active boolean not null default true,
  default_address jsonb,
  updated_at timestamptz not null default now(),
  constraint profiles_address_object check (default_address is null or jsonb_typeof(default_address) = 'object')
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  title text not null,
  description text,
  style public.product_style not null,
  category public.product_category not null,
  size_label public.product_size_label not null,
  chest_inch numeric(6,2),
  waist_inch numeric(6,2),
  length_inch numeric(6,2),
  condition_badge text,
  price numeric(12,2) not null check (price >= 0),
  images text[] not null default '{}',
  status public.product_status not null default 'available',
  reserved_by uuid references auth.users(id) on delete set null,
  reserved_until timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  source_ingestion_key text unique,
  draft_review_notes text[] not null default '{}',
  constraint products_reservation_consistency check (
    (status = 'reserved' and reserved_by is not null and reserved_until is not null)
    or (status <> 'reserved' and reserved_by is null and reserved_until is null)
  )
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  total_amount numeric(12,2) not null check (total_amount >= 0),
  shipping_fee numeric(12,2) not null default 0 check (shipping_fee >= 0),
  shipping_type public.shipping_type not null,
  merged_into_order_id uuid references public.orders(id) on delete set null,
  shipping_address jsonb,
  payment_status public.payment_status not null default 'pending',
  slip_url text,
  slip_ref text unique,
  fulfillment_status public.fulfillment_status not null default 'unfulfilled',
  tracking_number text,
  processed_by uuid references auth.users(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  constraint orders_address_object check (shipping_address is null or jsonb_typeof(shipping_address) = 'object'),
  constraint hold_merge_no_shipping check (shipping_type <> 'hold_for_merge' or shipping_fee = 0)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  price_at_purchase numeric(12,2) not null check (price_at_purchase >= 0),
  unique (order_id, product_id)
);

create or replace function public.capture_order_paid_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.payment_status = 'paid' and old.payment_status <> 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;
  return new;
end;
$$;
create trigger orders_capture_paid_at before update of payment_status on public.orders
for each row execute function public.capture_order_paid_at();

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  target_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

create table public.product_ingestion_events (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  ingestion_key text not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('draft_created', 'published')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (ingestion_key, action)
);

create index products_status_reservation_idx on public.products (status, reserved_until);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index order_items_product_idx on public.order_items (product_id);
create index audit_logs_actor_created_idx on public.admin_audit_logs (actor_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Role lookup uses a fixed search path and bypasses profile RLS to avoid policy recursion.
create or replace function public.current_user_role()
returns public.user_role language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.is_active;
$$;

create or replace function public.is_staff_or_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_user_role() in ('staff', 'admin'), false);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- Atomically reserve the full requested set, or reserve none. Expired holds are reclaimable.
create or replace function public.reserve_products_for_order(p_product_ids uuid[])
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_until timestamptz := now() + interval '15 minutes';
  v_count integer;
  v_updated integer;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles where id = v_user_id and is_active and role = 'customer'
  ) then
    raise exception 'Active customer authentication required' using errcode = '42501';
  end if;
  if p_product_ids is null or cardinality(p_product_ids) = 0 or cardinality(p_product_ids) > 100
     or array_position(p_product_ids, null) is not null then
    raise exception 'Provide 1 to 100 product ids' using errcode = '22023';
  end if;
  select count(distinct x) into v_count from unnest(p_product_ids) as x;
  if v_count <> cardinality(p_product_ids) then
    raise exception 'Duplicate product ids are not allowed' using errcode = '22023';
  end if;

  -- Lock rows in stable order to prevent concurrent reservations and reduce deadlocks.
  perform p.id from public.products p
   where p.id = any(p_product_ids) order by p.id for update;
  select count(*) into v_count from public.products p where p.id = any(p_product_ids);
  if v_count <> cardinality(p_product_ids) then
    raise exception 'One or more products do not exist' using errcode = 'P0002';
  end if;
  update public.products p
     set status = 'reserved', reserved_by = v_user_id, reserved_until = v_until
   where p.id = any(p_product_ids)
     and (p.status = 'available' or (p.status = 'reserved' and p.reserved_until <= now()));
  get diagnostics v_updated = row_count;
  if v_updated <> cardinality(p_product_ids) then
    raise exception 'One or more products are unavailable' using errcode = '40001';
  end if;
  return v_until;
end;
$$;

create or replace function public.release_expired_product_reservations()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  update public.products
     set status = 'available', reserved_by = null, reserved_until = null
   where status = 'reserved' and reserved_until <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.product_ingestion_events enable row level security;

create policy profiles_read_self_or_staff on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff_or_admin()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_admin_update on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy products_public_read_available on public.products for select to anon, authenticated
  using (status in ('available', 'reserved') or (select public.is_staff_or_admin()));
create policy products_staff_insert on public.products for insert to authenticated
  with check ((select public.is_staff_or_admin()) and (created_by is null or created_by = (select auth.uid())));
create policy products_staff_update on public.products for update to authenticated
  using ((select public.is_staff_or_admin())) with check ((select public.is_staff_or_admin()));
create policy products_admin_delete on public.products for delete to authenticated
  using ((select public.is_admin()));

create policy orders_read_owner_or_staff on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff_or_admin()));
create policy orders_customer_insert on public.orders for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.current_user_role()) = 'customer');
create policy orders_owner_update_pending on public.orders for update to authenticated
  using (user_id = (select auth.uid()) and payment_status in ('pending', 'verifying'))
  with check (user_id = (select auth.uid()) and payment_status in ('pending', 'verifying'));
create policy orders_staff_update on public.orders for update to authenticated
  using ((select public.is_staff_or_admin())) with check ((select public.is_staff_or_admin()));

create policy order_items_read_owner_or_staff on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
    and (o.user_id = (select auth.uid()) or (select public.is_staff_or_admin()))));
create policy order_items_customer_insert on public.order_items for insert to authenticated
  with check (exists (select 1 from public.orders o where o.id = order_id
    and o.user_id = (select auth.uid()) and o.payment_status = 'pending'
    and (select public.current_user_role()) = 'customer'));
create policy order_items_staff_manage on public.order_items for all to authenticated
  using ((select public.is_staff_or_admin())) with check ((select public.is_staff_or_admin()));

create policy audit_admin_read on public.admin_audit_logs for select to authenticated
  using ((select public.is_admin()));
create policy audit_admin_insert on public.admin_audit_logs for insert to authenticated
  with check ((select public.is_admin()) and actor_id = (select auth.uid()));

create policy product_ingestion_events_staff_read on public.product_ingestion_events for select to authenticated
  using ((select public.is_staff_or_admin()));
create policy product_ingestion_events_staff_insert on public.product_ingestion_events for insert to authenticated
  with check ((select public.is_staff_or_admin()) and actor_id = (select auth.uid()));
grant select, insert on public.product_ingestion_events to authenticated;

-- Do not expose privileged helpers or reservation maintenance to browser roles.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.current_user_role() from public, anon;
revoke all on function public.is_staff_or_admin() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.reserve_products_for_order(uuid[]) from public, anon;
grant execute on function public.reserve_products_for_order(uuid[]) to authenticated;
revoke all on function public.release_expired_product_reservations() from public, anon, authenticated;
revoke update (role, is_active) on public.profiles from authenticated;
grant update (email, full_name, phone, default_address) on public.profiles to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_staff_or_admin() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Storefront customization, finance preferences, and admin-only bookkeeping.
create table public.store_settings (
  id boolean primary key default true check (id),
  brand_name text not null default 'DD SHOP', brand_tagline text not null default 'Curated wardrobe',
  logo_url text, hero_kicker text not null default 'CURATED 1-OF-1 VINTAGE & BOUTIQUE',
  hero_title text not null default 'A little piece', hero_emphasis text not null default 'of you.',
  hero_subtitle text not null default 'คัดสรรเสื้อผ้าชิ้นพิเศษจากเกาหลีและญี่ปุ่น ให้ทุกวันเป็นวันที่แต่งตัวในแบบของคุณ',
  hero_image_url text, location_text text not null default 'BANGKOK · THAILAND',
  promise_text text not null default 'คัดเกรดพรีเมียม · ซักอบไอน้ำ · ส่งไวทั่วไทย',
  hero_cta_label text not null default 'เลือกชมคอลเลกชัน', collection_title text not null default 'New arrivals',
  collection_subtitle text not null default 'คอลเลกชันล่าสุด', footer_tagline text not null default 'DRESS LIKE YOURSELF',
  shipping_fee numeric(12,2) not null default 50 check (shipping_fee >= 0),
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (true) on conflict (id) do nothing;
create table public.finance_settings (
  id boolean primary key default true check (id), business_name text not null default 'DD SHOP', tax_id text,
  business_type text not null default 'individual' check (business_type in ('individual','company','partnership')),
  fiscal_year_start_month smallint not null default 1 check (fiscal_year_start_month between 1 and 12),
  vat_registered boolean not null default false, vat_rate numeric(5,2) not null default 7 check (vat_rate between 0 and 100),
  prices_include_vat boolean not null default true, vat_effective_from date,
  accounting_basis text not null default 'cash' check (accounting_basis in ('cash','accrual')),
  updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now()
);
insert into public.finance_settings (id) values (true) on conflict (id) do nothing;
create table public.business_expenses (
  id uuid primary key default gen_random_uuid(), expense_date date not null default current_date,
  category text not null check (category in ('inventory','shipping','packaging','platform_fee','marketing','rent','utilities','professional_fee','equipment','other')),
  description text not null check (length(trim(description)) between 2 and 500), payee text, document_number text, tax_invoice_number text,
  amount_before_tax numeric(12,2) not null check (amount_before_tax >= 0), input_vat numeric(12,2) not null default 0 check (input_vat >= 0),
  input_vat_claimable boolean not null default false, withholding_tax numeric(12,2) not null default 0 check (withholding_tax >= 0),
  payment_method text not null default 'bank_transfer' check (payment_method in ('cash','bank_transfer','card','promptpay','other')),
  notes text, created_by uuid not null references auth.users(id) on delete restrict, created_at timestamptz not null default now()
);

-- OpenBot configuration and scoped machine pairings. Run migration
-- supabase/openbot-admin-settings.sql after product-drafts.sql on existing DBs.
create table public.openbot_settings (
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

create table public.openbot_pairings (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz
);
create index openbot_pairings_active_idx on public.openbot_pairings (expires_at) where revoked_at is null;

create table public.openbot_ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  pairing_id uuid references public.openbot_pairings(id) on delete set null,
  ingestion_key text,
  sku text,
  status text not null check (status in ('created', 'duplicate', 'rejected', 'failed')),
  product_id uuid references public.products(id) on delete set null,
  message text,
  created_at timestamptz not null default now()
);
create index openbot_runs_created_idx on public.openbot_ingestion_runs (created_at desc);
alter table public.openbot_settings enable row level security;
alter table public.openbot_pairings enable row level security;
alter table public.openbot_ingestion_runs enable row level security;
create policy openbot_settings_admin_read on public.openbot_settings for select to authenticated
  using ((select public.is_admin()));
create policy openbot_settings_admin_write on public.openbot_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy openbot_pairings_admin_read on public.openbot_pairings for select to authenticated
  using ((select public.is_admin()));
create policy openbot_pairings_admin_insert on public.openbot_pairings for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()));
create policy openbot_pairings_admin_update on public.openbot_pairings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy openbot_runs_admin_read on public.openbot_ingestion_runs for select to authenticated
  using ((select public.is_admin()));
grant select, insert, update on public.openbot_settings to authenticated;
grant select, insert, update on public.openbot_pairings to authenticated;
grant select on public.openbot_ingestion_runs to authenticated;
create index orders_paid_at_idx on public.orders (paid_at desc) where payment_status = 'paid';
create index business_expenses_date_idx on public.business_expenses (expense_date desc);
alter table public.store_settings enable row level security;
alter table public.finance_settings enable row level security;
alter table public.business_expenses enable row level security;
create policy store_settings_public_read on public.store_settings for select to anon, authenticated using (true);
create policy store_settings_admin_write on public.store_settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy finance_settings_admin_only on public.finance_settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy business_expenses_admin_only on public.business_expenses for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()) and created_by = (select auth.uid()));
grant select on public.store_settings to anon, authenticated;
grant insert, update on public.store_settings to authenticated;
grant select, insert, update, delete on public.finance_settings, public.business_expenses to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-assets', 'store-assets', true, 8388608, array['image/jpeg','image/png','image/webp','image/avif']);
create policy store_assets_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'store-assets');
create policy store_assets_admin_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'store-assets' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_admin())
);
create policy store_assets_admin_delete on storage.objects for delete to authenticated using (
  bucket_id = 'store-assets' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_admin())
);

