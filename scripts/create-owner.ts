/**
 * One-time Owner Bootstrap Script
 * Usage:
 *   VITE_SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=xxx OWNER_TEMP_PASSWORD=xxx npx tsx scripts/create-owner.ts
 * Never hardcode passwords or commit service role keys!
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ownerEmail = process.env.OWNER_BOOTSTRAP_EMAIL || 'anshmistry10608@gmail.com';
const ownerPassword = process.env.OWNER_TEMP_PASSWORD;

if (!url || !serviceKey || !ownerPassword) {
  console.error('Missing required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OWNER_TEMP_PASSWORD');
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

async function main() {
  const { data: created, error } = await admin.auth.admin.createUser({
    email: ownerEmail,
    password: ownerPassword,
    email_confirm: true,
    user_metadata: { full_name: 'Ansh Mistry', role: 'owner' }
  });

  if (error) {
    console.error('Failed to create owner auth user:', error.message);
    process.exit(1);
  }

  const userId = created.user.id;
  const { error: profErr } = await admin.from('profiles').upsert({
    id: userId,
    email: ownerEmail,
    full_name: 'Ansh Mistry',
    role: 'owner',
    language: 'en',
    active: true,
    can_view_owner_contact: true
  });

  if (profErr) {
    console.error('Failed to upsert owner profile:', profErr.message);
    process.exit(1);
  }

  console.log(`Owner account created for ${ownerEmail} (${userId}).`);
  console.log('Please log in and change your password immediately.');
}

main();
