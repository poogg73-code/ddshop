-- Apply once to an existing DD SHOP database. These settings and books are admin-only,
-- except store_settings which exposes only storefront presentation values and delivery fee.
alter table public.orders add column if not exists paid_at timestamptz;
update public.orders set paid_at = created_at where payment_status = 'paid' and paid_at is null;
create index if not exists orders_paid_at_idx on public.orders (paid_at desc) where payment_status = 'paid';
create or replace function public.capture_order_paid_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.payment_status = 'paid' and old.payment_status <> 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists orders_capture_paid_at on public.orders;
create trigger orders_capture_paid_at before update of payment_status on public.orders
for each row execute function public.capture_order_paid_at();

create table if not exists public.store_settings (
  id boolean primary key default true check (id),
  brand_name text not null default 'DD SHOP',
  brand_tagline text not null default 'Curated wardrobe',
  logo_url text,
  hero_kicker text not null default 'CURATED 1-OF-1 VINTAGE & BOUTIQUE',
  hero_title text not null default 'A little piece',
  hero_emphasis text not null default 'of you.',
  hero_subtitle text not null default 'คัดสรรเสื้อผ้าชิ้นพิเศษจากเกาหลีและญี่ปุ่น ให้ทุกวันเป็นวันที่แต่งตัวในแบบของคุณ',
  hero_image_url text,
  location_text text not null default 'BANGKOK · THAILAND',
  promise_text text not null default 'คัดเกรดพรีเมียม · ซักอบไอน้ำ · ส่งไวทั่วไทย',
  hero_cta_label text not null default 'เลือกชมคอลเลกชัน',
  collection_title text not null default 'New arrivals',
  collection_subtitle text not null default 'คอลเลกชันล่าสุด',
  footer_tagline text not null default 'DRESS LIKE YOURSELF',
  shipping_fee numeric(12,2) not null default 50 check (shipping_fee >= 0),
  updated_at timestamptz not null default now()
);
alter table public.store_settings add column if not exists hero_cta_label text not null default 'เลือกชมคอลเลกชัน';
alter table public.store_settings add column if not exists collection_title text not null default 'New arrivals';
alter table public.store_settings add column if not exists collection_subtitle text not null default 'คอลเลกชันล่าสุด';
alter table public.store_settings add column if not exists footer_tagline text not null default 'DRESS LIKE YOURSELF';
insert into public.store_settings (id) values (true) on conflict (id) do nothing;
alter table public.store_settings enable row level security;
drop policy if exists store_settings_public_read on public.store_settings;
create policy store_settings_public_read on public.store_settings for select to anon, authenticated using (true);
drop policy if exists store_settings_admin_write on public.store_settings;
create policy store_settings_admin_write on public.store_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create table if not exists public.finance_settings (
  id boolean primary key default true check (id),
  business_name text not null default 'DD SHOP',
  tax_id text,
  business_type text not null default 'individual' check (business_type in ('individual','company','partnership')),
  fiscal_year_start_month smallint not null default 1 check (fiscal_year_start_month between 1 and 12),
  vat_registered boolean not null default false,
  vat_rate numeric(5,2) not null default 7 check (vat_rate between 0 and 100),
  prices_include_vat boolean not null default true,
  vat_effective_from date,
  accounting_basis text not null default 'cash' check (accounting_basis in ('cash','accrual')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.finance_settings (id) values (true) on conflict (id) do nothing;
alter table public.finance_settings enable row level security;
drop policy if exists finance_settings_admin_only on public.finance_settings;
create policy finance_settings_admin_only on public.finance_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create table if not exists public.business_expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category text not null check (category in ('inventory','shipping','packaging','platform_fee','marketing','rent','utilities','professional_fee','equipment','other')),
  description text not null check (length(trim(description)) between 2 and 500),
  payee text,
  document_number text,
  tax_invoice_number text,
  amount_before_tax numeric(12,2) not null check (amount_before_tax >= 0),
  input_vat numeric(12,2) not null default 0 check (input_vat >= 0),
  input_vat_claimable boolean not null default false,
  withholding_tax numeric(12,2) not null default 0 check (withholding_tax >= 0),
  payment_method text not null default 'bank_transfer' check (payment_method in ('cash','bank_transfer','card','promptpay','other')),
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists business_expenses_date_idx on public.business_expenses (expense_date desc);
alter table public.business_expenses enable row level security;
drop policy if exists business_expenses_admin_only on public.business_expenses;
create policy business_expenses_admin_only on public.business_expenses for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()) and created_by = (select auth.uid()));

revoke all on public.finance_settings, public.business_expenses from anon, authenticated;
grant select on public.store_settings to anon, authenticated;
grant insert, update on public.store_settings to authenticated;
grant select, insert, update, delete on public.finance_settings, public.business_expenses to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-assets', 'store-assets', true, 8388608, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists store_assets_public_read on storage.objects;
create policy store_assets_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'store-assets');
drop policy if exists store_assets_admin_insert on storage.objects;
create policy store_assets_admin_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'store-assets' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_admin())
);
drop policy if exists store_assets_admin_delete on storage.objects;
create policy store_assets_admin_delete on storage.objects for delete to authenticated using (
  bucket_id = 'store-assets' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_admin())
);
