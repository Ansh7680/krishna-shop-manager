# KRISHNA TRADERS & KRISHNA INTERIOR – Shop Manager

A complete, mobile-first Progressive Web App (PWA) for managing inventory (Shop + Godown), multi-item GST billing with split payments, udhaar ledger, labour wages/attendance/payslips, daily cash counter, UPI/bank accounts, reminders, WhatsApp daily reports, Gmail inbox, Recycle Bin, and exports.

**Languages:** English, हिंदी (Hindi), ગુજરાતી (Gujarati)  
**Currency:** Indian Rupee (`₹`) with Indian digit grouping (`₹1,25,000`)  
**Dates & Time Zone:** `DD/MM/YYYY` • `Asia/Kolkata` (IST)

---

## Quick Start (Runs Immediately in Local Demo Mode)

```bash
cd krishna-shop-manager
npm install
npm run dev
```

Open `http://localhost:5173`. Even before connecting Supabase, the app runs smoothly in **Local Demo Mode** with realistic Krishna Traders & Krishna Interior sample data persisted in your browser (`localStorage`), plus Quick Demo Role Switchers (Owner / Manager / Accountant / Staff) so you can try every workflow right away.

---

## Production Setup (Step-by-Step in Plain Language)

### 1. Create a Supabase Project
1. Go to https://supabase.com and create a free project (choose Mumbai `ap-south-1` region for fastest speed in India).
2. Copy **Project URL**, **Anon Key**, and **Project Ref ID** from *Project Settings → API*.
3. Copy `.env.example` to `.env` and fill in the `VITE_SUPABASE_*` variables.

### 2. Run Database Migrations
Run the SQL files in **SQL Editor** (or via `supabase db push`) in order:
1. `supabase/migrations/0001_init_core_auth_rls.sql`
2. `supabase/migrations/0002_inventory_catalogue.sql`
3. `supabase/migrations/0003_sales_purchases_returns_bookings.sql`
4. `supabase/migrations/0004_ledger_wages_cash_upi.sql`
5. `supabase/migrations/0005_payments_reminders_reports_safety.sql`
6. `supabase/migrations/0006_rls_and_storage_policies.sql`

To verify Staff cannot read sales, ledger, UPI, or other users' profiles, run:
- `supabase/tests/rls_isolation_test.sql` (uses a transaction + `ROLLBACK` so no test data stays behind).

*(Optional Demo Seed)* `supabase/seed.sql` is guarded and will NOT run on production unless you explicitly run `SET app.load_demo = 'true';` first.

### 3. Create the First Owner Account (`anshmistry10608@gmail.com`)
Run the one-time bootstrap script (never commit your service role key or password):
```bash
VITE_SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \
OWNER_TEMP_PASSWORD="YourStrongPasswordHere" \
npx tsx scripts/create-owner.ts
```
You can also enable **Google Sign-In** in *Supabase Dashboard → Authentication → Providers → Google*.

### 4. Set Server Secrets & Deploy Edge Functions
All API keys stay strictly on the server inside Supabase Secrets (never in frontend `.env`):
```bash
supabase secrets set PAYMENT_PROVIDER=razorpay
supabase secrets set RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=...
# Optional Cashfree adapter:
# supabase secrets set PAYMENT_PROVIDER=cashfree CASHFREE_APP_ID=... CASHFREE_SECRET_KEY=... CASHFREE_ENV=sandbox
# Optional Twilio automatic WhatsApp/SMS (otherwise app runs in Mode 2 one-tap wa.me):
# supabase secrets set TWILIO_ACCOUNT_SID=... TWILIO_AUTH_TOKEN=... TWILIO_WHATSAPP_FROM=whatsapp:+14155238886 TWILIO_SMS_FROM=+1...
# Optional Gmail read-only OAuth:
# supabase secrets set GOOGLE_GMAIL_CLIENT_ID=... GOOGLE_GMAIL_CLIENT_SECRET=... GMAIL_TOKEN_ENCRYPTION_KEY=...

supabase functions deploy create-payment-link payment-webhook send-message daily-report daily-backup permanent-delete gmail-inbox
```

> **WhatsApp Group Note:** The official WhatsApp Business API does not support automatic posting to WhatsApp groups. Daily reports can be auto-sent to an individual number via Twilio, or shared to any group in one tap using the **Send on WhatsApp** (`wa.me`) button.

### 5. Schedule Daily Jobs (`pg_cron`)
In *Supabase Dashboard → Database → Extensions*, enable `pg_cron` and `pg_net`, then schedule:
- **Daily Report:** 8:00 PM IST (`30 14 * * *` UTC) → calls `daily-report`
- **Daily Backup:** 2:00 AM IST (`30 20 * * *` UTC) → calls `daily-backup` (stores snapshots in private `backups` bucket permanently)

### 6. Deploy Frontend (Vercel or Netlify)
1. Push `krishna-shop-manager/` to GitHub.
2. Import into Vercel or Netlify.
3. Build command: `npm run build` • Output directory: `dist`.
4. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_PROJECT_ID` as environment variables.

### 7. Install as a Mobile App (PWA)
- **Android (Chrome):** Open the site → tap **"Install App"** banner (or Chrome menu `⋮ → Add to Home screen`).
- **iPhone (Safari):** Open the site → tap **Share** icon → **"Add to Home Screen"**.
- Recent data stays cached offline, and offline changes show a **"Pending Sync"** badge.

---

## Commands
- `npm run dev` — Start local dev server
- `npm run build` — TypeScript check + production Vite + PWA build
- `npm run lint` — ESLint check
- `npm run preview` — Preview production build locally
