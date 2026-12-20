-- seed.sql (DEMO ONLY – NOT applied to production by default)
-- To load demo data explicitly, run:
--   SET app.load_demo = 'true';
--   \i supabase/seed.sql

do $$
begin
  if current_setting('app.load_demo', true) is distinct from 'true' then
    raise notice 'Skipping demo seed. Run SET app.load_demo = ''true''; first to load demo records.';
    return;
  end if;

  insert into public.shop_profile (shop_name_primary, shop_name_secondary, gst_number, address, phone, email, upi_id, owner_name, owner_mobile)
  values ('KRISHNA TRADERS', 'KRISHNA INTERIOR', '24ABCPK1234F1Z5', 'Station Road, Surat, Gujarat', '+91 98250 12345', 'anshmistry10608@gmail.com', 'krishnatraders@okicici', 'Ansh Mistry', '+91 98250 12345')
  on conflict do nothing;

  insert into public.locations (name, code, address, is_default) values
    ('Main Shop', 'SHOP', 'Station Road, Surat', true),
    ('Godown #1', 'GDN1', 'GIDC Plot 44, Surat', false)
  on conflict (code) do nothing;

  insert into public.item_categories (name) values
    ('Plywood & Boards'),
    ('Laminates & Veneer'),
    ('Paints & Adhesives'),
    ('Interior Hardware'),
    ('Pipes & Fittings')
  on conflict (name) do nothing;

  insert into public.reminder_templates (type, template_en, template_hi, template_gu) values
    ('ledger_due',
     'Namaste {party}, reminder from {shop}: payment of {amount} is due on {due_date}.',
     'नमस्ते {party}, {shop} की ओर से स्मरण: {amount} का भुगतान {due_date} तक देय है।',
     'નમસ્તે {party}, {shop} તરફથી વિનંતી: {amount} ની ચુકવણી {due_date} સુધી બાકી છે.')
  on conflict (type) do nothing;

  raise notice 'Demo seed loaded successfully.';
end $$;
