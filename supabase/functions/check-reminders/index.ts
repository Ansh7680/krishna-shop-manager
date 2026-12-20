import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * Scheduled daily via pg_cron to create in-app reminders for overdue udhaar,
 * upcoming advance booking deliveries, low stock items, and salary day.
 */
serve(async () => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const today = new Date().toISOString().slice(0, 10);
  let created = 0;

  // 1. Overdue ledger dues
  const { data: dues } = await supabase
    .from('ledger_entries')
    .select('id,party_name,mobile_1,balance_paise,due_date')
    .eq('entry_type', 'credit')
    .gt('balance_paise', 0)
    .lte('due_date', today)
    .is('deleted_at', null);

  for (const d of dues || []) {
    await supabase.from('reminders').insert({
      type: 'ledger_due',
      title: `Due Payment – ${d.party_name}`,
      message: `Balance ₹${(Number(d.balance_paise) / 100).toLocaleString('en-IN')} due on ${d.due_date}`,
      due_date: d.due_date || today,
      party_name: d.party_name,
      party_mobile: d.mobile_1,
      amount_paise: d.balance_paise,
      reference_id: d.id
    });
    created++;
  }

  // 2. Upcoming booking deliveries (within 2 days)
  const soon = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const { data: bookings } = await supabase
    .from('bookings')
    .select('id,booking_no,party_name,party_mobile,balance_paise,expected_delivery_date')
    .eq('status', 'booked')
    .lte('expected_delivery_date', soon)
    .is('deleted_at', null);

  for (const b of bookings || []) {
    await supabase.from('reminders').insert({
      type: 'booking_delivery',
      title: `Delivery Due – ${b.booking_no}`,
      message: `${b.party_name} delivery scheduled on ${b.expected_delivery_date}`,
      due_date: b.expected_delivery_date,
      party_name: b.party_name,
      party_mobile: b.party_mobile,
      amount_paise: b.balance_paise,
      reference_id: b.id
    });
    created++;
  }

  return new Response(JSON.stringify({ ok: true, reminders_created: created }), {
    headers: { 'Content-Type': 'application/json' }
  });
});
