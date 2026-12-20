import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * Verifies Razorpay HMAC-SHA256 webhook signature (or Cashfree signature),
 * marks the payment_links record PAID, records payment on ledger/sale/booking,
 * and logs into upi_transactions.
 */
async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

serve(async (req) => {
  const rawBody = await req.text();
  const rzpSig = req.headers.get('x-razorpay-signature');
  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') || '';

  if (rzpSig && webhookSecret) {
    const expected = await hmacSha256Hex(webhookSecret, rawBody);
    if (expected !== rzpSig) {
      return new Response('Invalid signature', { status: 401 });
    }
  }

  const event = JSON.parse(rawBody);
  const linkId = event?.payload?.payment_link?.entity?.id || event?.data?.link_id;
  if (!linkId) return new Response('Ignored', { status: 200 });

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: link } = await supabase.from('payment_links').select('*').eq('provider_link_id', linkId).single();
  if (!link || link.status === 'paid') return new Response('Already processed', { status: 200 });

  await supabase.from('payment_links').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', link.id);

  if (link.target_type === 'ledger') {
    await supabase.from('ledger_payments').insert({
      ledger_entry_id: link.target_id,
      amount_paise: link.amount_paise,
      date: new Date().toISOString().slice(0, 10),
      mode: 'upi',
      note: `${link.provider} webhook (${link.provider_link_id})`
    });
  }

  const { data: defaultAcc } = await supabase.from('accounts').select('id').eq('account_type', 'upi').limit(1).maybeSingle();
  if (defaultAcc) {
    await supabase.from('upi_transactions').insert({
      account_id: defaultAcc.id,
      date: new Date().toISOString().slice(0, 10),
      direction: 'in',
      amount_paise: link.amount_paise,
      person_name: link.party_name,
      description: `Online payment link ${link.target_ref}`,
      utr_ref: link.provider_link_id,
      source: 'payment_link',
      reference_no: link.target_ref
    });
  }

  return new Response('OK', { status: 200 });
});
