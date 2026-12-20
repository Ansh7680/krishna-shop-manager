import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders } from '../_shared/cors.ts';

/**
 * Sends WhatsApp or SMS via Twilio when keys are configured.
 * Otherwise returns fallback=true with a ready-to-open wa.me deep link.
 */
serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const { to, message, channel = 'whatsapp' } = await req.json();
  const sid = Deno.env.get('TWILIO_ACCOUNT_SID');
  const token = Deno.env.get('TWILIO_AUTH_TOKEN');
  const fromWa = Deno.env.get('TWILIO_WHATSAPP_FROM');
  const fromSms = Deno.env.get('TWILIO_SMS_FROM');

  const digits = String(to || '').replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;
  const waLink = `https://wa.me/${phone}?text=${encodeURIComponent(message || '')}`;

  if (!sid || !token || (channel === 'whatsapp' && !fromWa) || (channel === 'sms' && !fromSms)) {
    return new Response(JSON.stringify({ sent: false, fallback: true, mode: 'manual', wa_link: waLink }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const form = new URLSearchParams();
  form.set('To', channel === 'whatsapp' ? `whatsapp:+${phone}` : `+${phone}`);
  form.set('From', channel === 'whatsapp' ? fromWa! : fromSms!);
  form.set('Body', message);

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: form.toString()
  });
  const data = await res.json();
  return new Response(JSON.stringify({ sent: res.ok, sid: data.sid, mode: 'twilio', wa_link: waLink }), {
    status: res.ok ? 200 : 502,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
});
