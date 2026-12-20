import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders } from '../_shared/cors.ts';

/**
 * Generates Google OAuth consent URL with read-only `gmail.readonly` scope.
 * Never returns tokens to the browser — exchanges code server-side and stores
 * encrypted tokens inside `gmail_connections`.
 */
serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const clientId = Deno.env.get('GOOGLE_GMAIL_CLIENT_ID');
  const redirectUri = Deno.env.get('GOOGLE_GMAIL_REDIRECT_URI');
  if (!clientId || !redirectUri) {
    return new Response(
      JSON.stringify({ configured: false, error: 'Gmail OAuth keys not set in Supabase secrets' }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    scope: 'https://www.googleapis.com/auth/gmail.readonly email'
  });

  return new Response(
    JSON.stringify({ configured: true, auth_url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
});
