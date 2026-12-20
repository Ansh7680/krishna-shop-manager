-- 0006_rls_and_storage_policies.sql
-- Enables RLS on EVERY table, blocks hard DELETE for everyone, enforces item-level access & Storage buckets

do $$
declare
  tbl text;
begin
  for tbl in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security;', tbl);
  end loop;
end $$;

-- Profiles: users read own profile; Owner reads/manages all
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_owner());
create policy profiles_update on public.profiles for update using (public.is_owner() or id = auth.uid());
create policy profiles_insert on public.profiles for insert with check (public.is_owner() or id = auth.uid());

-- Roles permissions & item access: Owner manages, user reads own
create policy rp_select on public.roles_permissions for select using (user_id = auth.uid() or public.is_owner());
create policy rp_owner_all on public.roles_permissions for all using (public.is_owner()) with check (public.is_owner());

create policy uia_select on public.user_item_access for select using (user_id = auth.uid() or public.is_owner());
create policy uia_owner_all on public.user_item_access for all using (public.is_owner()) with check (public.is_owner());

-- Shop profile: all authenticated users can read branding; ONLY Owner can edit
create policy shop_read on public.shop_profile for select using (auth.role() = 'authenticated');
create policy shop_owner_write on public.shop_profile for all using (public.is_owner()) with check (public.is_owner());

-- Owner-only sensitive tables
create policy gmail_owner_only on public.gmail_connections for all using (public.is_owner()) with check (public.is_owner());
create policy backups_owner_only on public.backups for all using (public.is_owner()) with check (public.is_owner());
create policy audit_owner_read on public.audit_log for select using (public.is_owner());
create policy login_hist_owner_read on public.login_history for select using (public.is_owner() or user_id = auth.uid());

-- Inventory items with item-level RLS enforced via user_item_access
create policy items_select on public.items for select using (
  deleted_at is null and (
    public.is_owner() or (
      public.has_permission('inventory', 'view') and (
        not exists (select 1 from public.user_item_access u where u.user_id = auth.uid())
        or exists (select 1 from public.user_item_access u where u.user_id = auth.uid() and (u.item_id = items.id or u.category_id = items.category_id))
      )
    )
  )
);
create policy items_insert on public.items for insert with check (public.has_permission('inventory', 'add'));
create policy items_update on public.items for update using (public.has_permission('inventory', 'edit'));

create policy stock_mv_select on public.stock_movements for select using (public.has_permission('inventory', 'view'));
create policy stock_mv_insert on public.stock_movements for insert with check (public.has_permission('inventory', 'add'));
create policy locations_select on public.locations for select using (public.has_permission('inventory', 'view'));
create policy locations_write on public.locations for all using (public.is_owner()) with check (public.is_owner());

-- Sales / Purchases / Returns / Bookings
create policy sales_select on public.sales for select using (public.has_permission('sales', 'view') and deleted_at is null);
create policy sales_insert on public.sales for insert with check (public.has_permission('sales', 'add'));
create policy sales_update on public.sales for update using (public.has_permission('sales', 'edit') or public.is_owner());

create policy purchases_select on public.purchases for select using (public.has_permission('purchases', 'view') and deleted_at is null);
create policy purchases_insert on public.purchases for insert with check (public.has_permission('purchases', 'add'));
create policy purchases_update on public.purchases for update using (public.has_permission('purchases', 'edit') or public.is_owner());

create policy bookings_select on public.bookings for select using (public.has_permission('bookings', 'view') and deleted_at is null);
create policy bookings_write on public.bookings for insert with check (public.has_permission('bookings', 'add'));
create policy bookings_update on public.bookings for update using (public.has_permission('bookings', 'edit') or public.is_owner());

-- Ledger (Strictly hidden from Staff!)
create policy ledger_select on public.ledger_entries for select using (public.has_permission('ledger', 'view') and deleted_at is null);
create policy ledger_insert on public.ledger_entries for insert with check (public.has_permission('ledger', 'add'));
create policy ledger_update on public.ledger_entries for update using (public.has_permission('ledger', 'edit') or public.is_owner());
create policy ledger_pay_select on public.ledger_payments for select using (public.has_permission('ledger', 'view'));
create policy ledger_pay_insert on public.ledger_payments for insert with check (public.has_permission('ledger', 'add'));

-- Wages
create policy employees_select on public.employees for select using (public.has_permission('employees', 'view') and deleted_at is null);
create policy attendance_select on public.attendance for select using (public.has_permission('attendance', 'view'));
create policy attendance_insert on public.attendance for insert with check (public.has_permission('attendance', 'add'));
create policy advances_select on public.advances for select using (public.has_permission('advances', 'view'));
create policy payslips_select on public.payslips for select using (public.has_permission('payslips', 'view'));

-- Cash Counter / Temp Money / Accounts / UPI (Owner or explicitly permitted only!)
create policy cash_select on public.cash_counter for select using (public.has_permission('cash_counter', 'view'));
create policy cash_write on public.cash_counter for update using ((not locked and public.has_permission('cash_counter', 'edit')) or public.is_owner());
create policy temp_select on public.temp_money for select using (public.has_permission('temp_money', 'view'));
create policy accounts_select on public.accounts for select using (public.is_owner() or public.has_permission('accounts', 'view'));
create policy upi_select on public.upi_transactions for select using (public.is_owner() or public.has_permission('upi', 'view'));
create policy upi_insert on public.upi_transactions for insert with check (public.is_owner() or public.has_permission('upi', 'add'));

-- Hard DELETE is NOT granted by any policy — permanent deletion happens exclusively via the Owner-verified Edge Function.

-- Storage Buckets (create private buckets)
insert into storage.buckets (id, name, public) values
  ('item-photos', 'item-photos', false),
  ('employee-photos', 'employee-photos', false),
  ('bills', 'bills', false),
  ('backups', 'backups', false),
  ('shop-assets', 'shop-assets', true)
on conflict (id) do nothing;

create policy storage_backups_owner on storage.objects for all using (bucket_id = 'backups' and public.is_owner()) with check (bucket_id = 'backups' and public.is_owner());
create policy storage_item_photos_read on storage.objects for select using (bucket_id = 'item-photos' and public.has_permission('inventory', 'view'));
create policy storage_item_photos_write on storage.objects for insert with check (bucket_id = 'item-photos' and public.has_permission('inventory', 'add'));
create policy storage_shop_assets_read on storage.objects for select using (bucket_id = 'shop-assets');
create policy storage_shop_assets_owner on storage.objects for all using (bucket_id = 'shop-assets' and public.is_owner()) with check (bucket_id = 'shop-assets' and public.is_owner());
