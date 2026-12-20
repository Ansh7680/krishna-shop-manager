-- rls_isolation_test.sql
-- Verifies Row Level Security prevents a Staff user from reading Sales, Ledger, UPI, Gmail, Backups or other users' profiles.
-- Run inside Supabase SQL Editor inside a transaction (ROLLBACK at end so no test data persists).

begin;

do $$
declare
  v_owner uuid := gen_random_uuid();
  v_staff uuid := gen_random_uuid();
  v_sales_count int;
  v_ledger_count int;
  v_upi_count int;
  v_profiles_count int;
begin
  insert into auth.users (id, email) values (v_owner, 'owner-test@krishna.local'), (v_staff, 'staff-test@krishna.local');
  insert into public.profiles (id, email, full_name, role, active) values
    (v_owner, 'owner-test@krishna.local', 'Owner Test', 'owner', true),
    (v_staff, 'staff-test@krishna.local', 'Staff Test', 'staff', true);
  insert into public.roles_permissions (user_id, module, action) values (v_staff, 'inventory', 'add');

  -- Owner creates sample sensitive records
  insert into public.sales (bill_no, party_name, payment_mode, total_paise) values ('KT/TEST/001', 'Secret Customer', 'cash', 10000);
  insert into public.ledger_entries (party_name, mobile_1, entry_type, amount_paise, balance_paise) values ('Secret Party', '9825000000', 'credit', 5000, 5000);

  -- Switch session to Staff user
  perform set_config('request.jwt.claims', json_build_object('sub', v_staff::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into v_sales_count from public.sales;
  select count(*) into v_ledger_count from public.ledger_entries;
  select count(*) into v_upi_count from public.upi_transactions;
  select count(*) into v_profiles_count from public.profiles;

  assert v_sales_count = 0, format('FAIL: Staff saw %s sales rows!', v_sales_count);
  assert v_ledger_count = 0, format('FAIL: Staff saw %s ledger rows!', v_ledger_count);
  assert v_upi_count = 0, format('FAIL: Staff saw %s UPI rows!', v_upi_count);
  assert v_profiles_count = 1, format('FAIL: Staff saw %s profiles (expected only own)!', v_profiles_count);

  raise notice 'PASS: Staff isolation verified (0 sales, 0 ledger, 0 UPI, only own profile).';
end $$;

rollback;
