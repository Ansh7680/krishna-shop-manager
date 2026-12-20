import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';

/**
 * Owner-only permanent deletion endpoint.
 * Re-verifies the Owner's password via Supabase Auth before performing a hard DELETE.
 */
const ALLOWED_TABLES = new Set([
  'items','parties','sales','purchases','sale_returns','purchase_returns',
  'bookings','ledger_entries','employees','advances','payslips','temp_money',
  'upi_transactions','locations','accounts'
]);

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const authHeader = req.headers.get('Authorization') || '';
  const { table, id, password } = await req.json();

  if (!ALLOWED_TABLES.has(table) || !id || !password) {
    return new Response(JSON.stringify({ error: 'Invalid request' }), { status: 400, headers: corsHeaders });
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } }
  });

  const { data: userData } = await userClient.auth.getUser();
  if (!userData.user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

  const { data: profile } = await admin.from('profiles').select('email,role').eq('id', userData.user.id).single();
  if (profile?.role !== 'owner') {
    return new Response(JSON.stringify({ error: 'Only Owner can permanently delete records' }), { status: 403, headers: corsHeaders });
  }

  // Re-verify password
  const { error: authErr } = await admin.auth.signInWithPassword({ email: profile.email, password });
  if (authErr) {
    return new Response(JSON.stringify({ error: 'Incorrect Owner password' }), { status: 401, headers: corsHeaders });
  }

  const { error: delErr } = await admin.from(table).delete().eq('id', id).not('deleted_at', 'is', null);
  if (delErr) {
    return new Response(JSON.stringify({ error: delErr.message }), { status: 500, headers: corsHeaders });
  }

  await admin.from('audit_log').insert({
    user_id: userData.user.id,
    user_email: profile.email,
    action: 'permanent_delete',
    module: table,
    record_id: id
  });

  return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
});
