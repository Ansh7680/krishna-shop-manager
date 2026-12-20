-- 0005_payments_reminders_reports_safety.sql
-- Payment Links, Reminders, Templates, Daily Reports, Gmail Connections, Backups & pg_cron

create table if not exists public.payment_links (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('razorpay','cashfree')),
  provider_link_id text unique not null,
  short_url text not null,
  target_type text not null check (target_type in ('sale','ledger','booking')),
  target_id uuid not null,
  target_ref text not null,
  party_name text not null,
  party_mobile text,
  amount_paise bigint not null check (amount_paise > 0),
  status text not null default 'created' check (status in ('created','paid','expired','cancelled')),
  paid_at timestamptz,
  mode text not null default 'sandbox',
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.reminder_templates (
  id uuid primary key default gen_random_uuid(),
  type text unique not null,
  enabled boolean not null default true,
  template_en text not null,
  template_hi text not null,
  template_gu text not null,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  title text not null,
  message text not null,
  due_date date not null default current_date,
  party_name text,
  party_mobile text,
  amount_paise bigint,
  reference_id uuid,
  read boolean not null default false,
  sent_via text,
  sent_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date unique not null,
  sales_paise bigint not null default 0,
  purchases_paise bigint not null default 0,
  cash_balance_paise bigint not null default 0,
  upi_in_paise bigint not null default 0,
  upi_out_paise bigint not null default 0,
  receivable_paise bigint not null default 0,
  payable_paise bigint not null default 0,
  low_stock_count integer not null default 0,
  present_count integer not null default 0,
  absent_count integer not null default 0,
  summary_text text not null,
  sent_at timestamptz,
  sent_mode text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

-- Encrypted Gmail tokens (Edge Functions access via service_role only; never exposed to browser)
create table if not exists public.gmail_connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id),
  google_email text not null,
  encrypted_access_token text not null,
  encrypted_refresh_token text not null,
  expires_at timestamptz,
  connected_at timestamptz not null default timezone('utc', now()),
  active boolean not null default true
);

create table if not exists public.backups (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  storage_path text not null,
  size_bytes bigint not null default 0,
  record_count integer not null default 0,
  trigger text not null check (trigger in ('manual','scheduled')),
  status text not null default 'success',
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id)
);

-- Audit triggers on sensitive tables
create trigger trg_audit_sales after insert or update on public.sales for each row execute function public.write_audit_log();
create trigger trg_audit_ledger after insert or update on public.ledger_entries for each row execute function public.write_audit_log();
create trigger trg_audit_upi after insert or update on public.upi_transactions for each row execute function public.write_audit_log();
create trigger trg_audit_cash after insert or update on public.cash_counter for each row execute function public.write_audit_log();

-- Note: Enable pg_cron in Supabase Dashboard -> Database -> Extensions, then run:
-- select cron.schedule('daily-report-8pm-ist', '30 14 * * *', $$select net.http_post(...);$$);
-- select cron.schedule('daily-backup-2am-ist', '30 20 * * *', $$select net.http_post(...);$$);
-- select cron.schedule('check-reminders-9am-ist', '30 3 * * *', $$select net.http_post(...);$$);
