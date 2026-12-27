-- DD SHOP schema for Supabase (PostgreSQL)
create extension if not exists pgcrypto with schema extensions;

create type public.user_role as enum ('customer', 'staff', 'admin');
create type public.product_style as enum ('korean', 'japanese', 'chinese');
create type public.product_category as enum ('dress', 'top', 'skirt', 'pants', 'outerwear');
create type public.product_size_label as enum ('F', 'S', 'M', 'L', 'XL');
create type public.product_status as enum ('available', 'reserved', 'sold');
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

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  target_id text,
  details jsonb,
  created_at timestamptz not null default now()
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

