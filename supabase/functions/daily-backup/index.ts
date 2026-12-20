import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * Exports all key tables to a date-stamped JSON snapshot inside the private `backups` Storage bucket.
 * Retention: keep all backups permanently.
 */
const TABLES = [
  'shop_profile','locations','item_categories','items','stock_movements','stock_transfers',
  'parties','sales','sale_items','purchases','purchase_items','bookings','ledger_entries',
  'ledger_payments','employees','attendance','advances','payslips','cash_counter','temp_money',
  'accounts','upi_transactions','payment_links','daily_reports'
];

serve(async () => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const snapshot: Record<string, unknown> = { exported_at: new Date().toISOString() };
  let totalRows = 0;

  for (const tbl of TABLES) {
    const { data } = await supabase.from(tbl).select('*');
    snapshot[tbl] = data || [];
    totalRows += (data || []).length;
  }

  const json = JSON.stringify(snapshot);
  const bytes = new TextEncoder().encode(json);
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `krishna_backup_${dateStr}_${Date.now()}.json`;

  const { error: uploadErr } = await supabase.storage.from('backups').upload(filename, bytes, {
    contentType: 'application/json',
    upsert: false
  });
  if (uploadErr) {
    return new Response(JSON.stringify({ ok: false, error: uploadErr.message }), { status: 500 });
  }

  await supabase.from('backups').insert({
    filename,
    storage_path: filename,
    size_bytes: bytes.byteLength,
    record_count: totalRows,
    trigger: 'scheduled',
    status: 'success'
  });

  return new Response(JSON.stringify({ ok: true, filename, record_count: totalRows }), {
    headers: { 'Content-Type': 'application/json' }
  });
});
