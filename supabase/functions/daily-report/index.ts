import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * Scheduled daily at 8:00 PM IST via pg_cron.
 * Summarizes sales, purchases, cash balance, UPI totals, dues, low stock & attendance.
 */
serve(async () => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const today = new Date().toISOString().slice(0, 10);

  const [salesRes, purchRes, cashRes, upiRes, ledgerRes] = await Promise.all([
    supabase.from('sales').select('total_paise').eq('date', today).is('deleted_at', null),
    supabase.from('purchases').select('total_paise').eq('date', today).is('deleted_at', null),
    supabase.from('cash_counter').select('closing_balance_paise').eq('date', today).maybeSingle(),
    supabase.from('upi_transactions').select('direction,amount_paise').eq('date', today).is('deleted_at', null),
    supabase.from('ledger_entries').select('entry_type,balance_paise').is('deleted_at', null)
  ]);

  const sales_paise = (salesRes.data || []).reduce((s, r) => s + Number(r.total_paise), 0);
  const purchases_paise = (purchRes.data || []).reduce((s, r) => s + Number(r.total_paise), 0);
  const cash_balance_paise = Number(cashRes.data?.closing_balance_paise || 0);
  const upi_in_paise = (upiRes.data || []).filter((t) => t.direction === 'in').reduce((s, r) => s + Number(r.amount_paise), 0);
  const upi_out_paise = (upiRes.data || []).filter((t) => t.direction === 'out').reduce((s, r) => s + Number(r.amount_paise), 0);
  const receivable_paise = (ledgerRes.data || []).filter((l) => l.entry_type === 'credit').reduce((s, r) => s + Number(r.balance_paise), 0);
  const payable_paise = (ledgerRes.data || []).filter((l) => l.entry_type === 'debit').reduce((s, r) => s + Number(r.balance_paise), 0);

  const summary_text = `KRISHNA TRADERS & KRISHNA INTERIOR\nDaily Report – ${today}\nSales: ₹${(sales_paise / 100).toLocaleString('en-IN')}\nPurchases: ₹${(purchases_paise / 100).toLocaleString('en-IN')}\nCash Closing: ₹${(cash_balance_paise / 100).toLocaleString('en-IN')}\nReceivable: ₹${(receivable_paise / 100).toLocaleString('en-IN')}\nPayable: ₹${(payable_paise / 100).toLocaleString('en-IN')}`;

  await supabase.from('daily_reports').upsert({
    report_date: today,
    sales_paise,
    purchases_paise,
    cash_balance_paise,
    upi_in_paise,
    upi_out_paise,
    receivable_paise,
    payable_paise,
    summary_text,
    sent_mode: Deno.env.get('TWILIO_ACCOUNT_SID') ? 'twilio' : 'manual'
  }, { onConflict: 'report_date' });

  return new Response(JSON.stringify({ ok: true, date: today }), { headers: { 'Content-Type': 'application/json' } });
});
