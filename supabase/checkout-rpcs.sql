-- Apply after schema.sql. Storage remains private and accepts only the owner's order path.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-slips', 'payment-slips', false, 4194304, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Customers upload their payment slips" on storage.objects
for insert to authenticated with check (
  bucket_id = 'payment-slips'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create or replace function public.complete_paid_order(p_order_id uuid, p_slip_url text, p_slip_ref text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders%rowtype;
  v_expected integer;
  v_updated integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if nullif(trim(p_slip_ref), '') is null or nullif(trim(p_slip_url), '') is null then
    raise exception 'Slip reference and URL are required' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.payment_status not in ('pending','verifying') then
    raise exception 'Order is unavailable for payment' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.orders where slip_ref = trim(p_slip_ref) and id <> p_order_id) then
    raise exception 'Slip has already been used' using errcode = '23505';
  end if;
  select count(*) into v_expected from public.order_items where order_id = p_order_id;
  if v_expected = 0 then raise exception 'Order has no products' using errcode = '23514'; end if;
  update public.products p
     set status = 'sold', reserved_by = null, reserved_until = null
   where p.id in (select oi.product_id from public.order_items oi where oi.order_id = p_order_id)
     and p.status = 'reserved' and p.reserved_by = v_order.user_id and p.reserved_until > now();
  get diagnostics v_updated = row_count;
  if v_updated <> v_expected then
    raise exception 'Product reservation expired or changed' using errcode = '40001';
  end if;
  update public.orders set payment_status = 'paid', paid_at = now(), slip_url = p_slip_url, slip_ref = trim(p_slip_ref)
   where id = p_order_id;
  return p_order_id;
end;
$$;

revoke all on function public.complete_paid_order(uuid,text,text) from public, anon, authenticated;
grant execute on function public.complete_paid_order(uuid,text,text) to service_role;
grant execute on function public.release_expired_product_reservations() to service_role;
