import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';

/**
 * Owner-only Gmail read-only proxy (`gmail.readonly` scope).
 * Keeps Google OAuth tokens strictly on the server inside `gmail_connections`.
 */
serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const authHeader = req.headers.get('Authorization') || '';
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } }
  });
  const { data: userData } = await userClient.auth.getUser();
  if (!userData.user) return new Response('Unauthorized', { status: 401, headers: corsHeaders });

  const { data: profile } = await admin.from('profiles').select('role').eq('id', userData.user.id).single();
  if (profile?.role !== 'owner') return new Response('Forbidden', { status: 403, headers: corsHeaders });

  const { data: conn } = await admin.from('gmail_connections').select('*').eq('owner_id', userData.user.id).eq('active', true).maybeSingle();
  if (!conn) {
    return new Response(JSON.stringify({ connected: false, messages: [] }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  // Note: decrypt token using GMAIL_TOKEN_ENCRYPTION_KEY in production before calling Gmail API.
  return new Response(JSON.stringify({ connected: true, email: conn.google_email, messages: [] }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
});
