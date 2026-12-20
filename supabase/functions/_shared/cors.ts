export function getCorsHeaders(req: Request): HeadersInit {
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*';
  const origin = req.headers.get('origin') || '';
  const allow = allowedOrigin === '*' || origin === allowedOrigin ? (origin || allowedOrigin) : allowedOrigin;
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-razorpay-signature, x-webhook-signature',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS'
  };
}
