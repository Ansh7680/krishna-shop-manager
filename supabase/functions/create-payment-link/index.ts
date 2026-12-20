import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';

/**
 * Creates a payment link via Razorpay (primary) or Cashfree (adapter)
 * for full or partial due amount on a Sale, Ledger Entry, or Booking.
 */
serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const body = await req.json();
    const { target_type, target_id, target_ref, party_name, party_mobile, amount_paise } = body;
    if (!amount_paise || amount_paise <= 0) {
      return new Response(JSON.stringify({ error: 'Invalid amount_paise' }), { status: 400, headers: corsHeaders });
    }

    const provider = Deno.env.get('PAYMENT_PROVIDER') || 'razorpay';
    let providerLinkId = '';
    let shortUrl = '';

    if (provider === 'razorpay') {
      const keyId = Deno.env.get('RAZORPAY_KEY_ID');
      const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
      if (!keyId || !keySecret) {
        return new Response(JSON.stringify({ error: 'Razorpay keys not configured in Supabase secrets' }), { status: 503, headers: corsHeaders });
      }
      const auth = btoa(`${keyId}:${keySecret}`);
      const rzpRes = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Math.round(amount_paise),
          currency: 'INR',
          description: `Krishna Traders – ${target_ref}`,
          customer: { name: party_name, contact: party_mobile || undefined },
          notify: { sms: false, email: false },
          notes: { target_type, target_id, target_ref }
        })
      });
      const data = await rzpRes.json();
      if (!rzpRes.ok) throw new Error(data?.error?.description || 'Razorpay API failed');
      providerLinkId = data.id;
      shortUrl = data.short_url;
    } else {
      const appId = Deno.env.get('CASHFREE_APP_ID');
      const secret = Deno.env.get('CASHFREE_SECRET_KEY');
      if (!appId || !secret) {
        return new Response(JSON.stringify({ error: 'Cashfree keys not configured in Supabase secrets' }), { status: 503, headers: corsHeaders });
      }
      const env = Deno.env.get('CASHFREE_ENV') === 'live' ? 'https://api.cashfree.com' : 'https://sandbox.cashfree.com';
      const cfRes = await fetch(`${env}/pg/links`, {
        method: 'POST',
        headers: {
          'x-client-id': appId,
          'x-client-secret': secret,
          'x-api-version': '2023-08-01',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          link_id: `kt_${crypto.randomUUID().slice(0, 12)}`,
          link_amount: Number((amount_paise / 100).toFixed(2)),
          link_currency: 'INR',
          link_purpose: `Krishna Traders – ${target_ref}`,
          customer_details: { customer_phone: party_mobile || '9999999999', customer_name: party_name }
        })
      });
      const data = await cfRes.json();
      if (!cfRes.ok) throw new Error(data?.message || 'Cashfree API failed');
      providerLinkId = data.link_id;
      shortUrl = data.link_url;
    }

    const { data: saved, error } = await supabase.from('payment_links').insert({
      provider,
      provider_link_id: providerLinkId,
      short_url: shortUrl,
      target_type,
      target_id,
      target_ref,
      party_name,
      party_mobile,
      amount_paise,
      status: 'created',
      mode: Deno.env.get('CASHFREE_ENV') === 'live' ? 'live' : 'sandbox'
    }).select().single();

    if (error) throw error;
    return new Response(JSON.stringify(saved), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500, headers: corsHeaders });
  }
});
