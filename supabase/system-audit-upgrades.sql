-- Apply after schema.sql and checkout-rpcs.sql.
-- Reserved products stay visible so a detail page can show the hold timer.
drop policy if exists products_public_read_available on public.products;
create policy products_public_read_available on public.products for select to anon, authenticated
  using (status in ('available', 'reserved') or (select public.is_staff_or_admin()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;
end;
$$;
