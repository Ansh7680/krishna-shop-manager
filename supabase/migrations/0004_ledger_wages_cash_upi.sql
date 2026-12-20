-- 0004_ledger_wages_cash_upi.sql
-- Udhaar Ledger, Payments Timeline, Employees, Attendance, Advances, Payslips, Cash Counter, Temp Money, Accounts & UPI

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  party_id uuid references public.parties(id),
  party_name text not null,
  company_name text,
  mobile_1 text not null,
  mobile_2 text,
  mobile_3 text,
  witness_name text,
  witness_mobile text,
  date date not null default current_date,
  due_date date,
  entry_type text not null check (entry_type in ('credit','debit')),
  amount_paise bigint not null check (amount_paise > 0),
  paid_paise bigint not null default 0,
  balance_paise bigint not null default 0,
  status text not null default 'pending' check (status in ('pending','partial','paid')),
  reference_type text,
  reference_id uuid,
  reference_no text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id)
);

create table if not exists public.ledger_payments (
  id uuid primary key default gen_random_uuid(),
  ledger_entry_id uuid not null references public.ledger_entries(id),
  amount_paise bigint not null check (amount_paise > 0),
  date date not null default current_date,
  mode text not null check (mode in ('cash','upi','bank')),
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id)
);

-- Automatically recompute ledger balance & status when payment is recorded
create or replace function public.recompute_ledger_balance()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  total_paid bigint;
  entry_amt bigint;
begin
  select coalesce(sum(amount_paise), 0) into total_paid
  from public.ledger_payments where ledger_entry_id = new.ledger_entry_id;
  select amount_paise into entry_amt
  from public.ledger_entries where id = new.ledger_entry_id;

  update public.ledger_entries
  set
    paid_paise = total_paid,
    balance_paise = greatest(0, entry_amt - total_paid),
    status = case
      when total_paid >= entry_amt then 'paid'
      when total_paid > 0 then 'partial'
      else 'pending'
    end,
    updated_at = timezone('utc', now())
  where id = new.ledger_entry_id;
  return new;
end;
$$;

create trigger trg_ledger_payment_recompute after insert on public.ledger_payments
for each row execute function public.recompute_ledger_balance();

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  role text not null,
  pay_type text not null check (pay_type in ('daily','monthly')),
  wage_paise bigint not null check (wage_paise >= 0),
  joining_date date not null default current_date,
  photo_path text,
  active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id),
  date date not null,
  status text not null check (status in ('present','absent','half_day')),
  overtime_hours numeric(5,2) not null default 0,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  unique (employee_id, date)
);

create table if not exists public.advances (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id),
  date date not null default current_date,
  amount_paise bigint not null check (amount_paise > 0),
  remaining_paise bigint not null default 0,
  monthly_instalment_paise bigint not null default 0,
  reason text not null,
  mode text not null default 'cash' check (mode in ('cash','upi','bank')),
  settled boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.payslips (
  id uuid primary key default gen_random_uuid(),
  payslip_no text unique not null,
  employee_id uuid not null references public.employees(id),
  month text not null,
  present_days integer not null default 0,
  half_days integer not null default 0,
  absent_days integer not null default 0,
  overtime_hours numeric(6,2) not null default 0,
  base_earned_paise bigint not null default 0,
  overtime_paise bigint not null default 0,
  gross_paise bigint not null default 0,
  advance_deducted_paise bigint not null default 0,
  net_pay_paise bigint not null default 0,
  paid boolean not null default false,
  paid_date date,
  paid_mode text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.cash_counter (
  id uuid primary key default gen_random_uuid(),
  date date unique not null,
  opening_balance_paise bigint not null default 0,
  cash_in_paise bigint not null default 0,
  cash_out_paise bigint not null default 0,
  closing_balance_paise bigint not null default 0,
  locked boolean not null default false,
  locked_at timestamptz,
  locked_by uuid references public.profiles(id),
  entries jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.temp_money (
  id uuid primary key default gen_random_uuid(),
  person_name text not null,
  phone text,
  amount_paise bigint not null check (amount_paise > 0),
  returned_paise bigint not null default 0,
  balance_paise bigint not null default 0,
  date date not null default current_date,
  expected_return_date date,
  purpose text not null,
  status text not null default 'pending' check (status in ('pending','partial','returned')),
  returns jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  account_type text not null check (account_type in ('cash','bank','upi')),
  bank_name text,
  account_number_last4 text,
  ifsc text,
  upi_id text,
  opening_balance_paise bigint not null default 0,
  is_default boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.upi_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  date date not null default current_date,
  direction text not null check (direction in ('in','out')),
  amount_paise bigint not null check (amount_paise > 0),
  person_name text not null,
  description text not null,
  utr_ref text,
  source text not null default 'manual',
  reference_no text,
  import_hash text unique,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);
