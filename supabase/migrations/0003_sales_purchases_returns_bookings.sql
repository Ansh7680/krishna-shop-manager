-- 0003_sales_purchases_returns_bookings.sql
-- Parties, Multi-item Sales/Purchases, Credit/Debit Note Returns, Advance Bookings

create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  party_type text not null default 'customer' check (party_type in ('customer','supplier','both')),
  company_name text,
  mobile_1 text not null,
  mobile_2 text,
  mobile_3 text,
  witness_name text,
  witness_mobile text,
  gst_number text,
  address text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id)
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  bill_no text unique not null,
  date date not null default current_date,
  party_id uuid references public.parties(id),
  party_name text not null,
  party_mobile text,
  party_address text,
  subtotal_paise bigint not null default 0,
  discount_paise bigint not null default 0,
  gst_total_paise bigint not null default 0,
  round_off_paise bigint not null default 0,
  total_paise bigint not null default 0,
  payment_mode text not null check (payment_mode in ('cash','online','split','credit')),
  cash_amount_paise bigint not null default 0,
  online_amount_paise bigint not null default 0,
  credit_amount_paise bigint not null default 0,
  paid_paise bigint not null default 0,
  balance_paise bigint not null default 0,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id)
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  item_id uuid not null references public.items(id),
  item_name text not null,
  hsn_code text,
  unit text not null,
  location_id uuid not null references public.locations(id),
  quantity numeric(14,3) not null check (quantity > 0),
  rate_paise bigint not null check (rate_paise >= 0),
  discount_paise bigint not null default 0,
  gst_percent numeric(5,2) not null default 0,
  taxable_paise bigint not null default 0,
  gst_paise bigint not null default 0,
  line_total_paise bigint not null default 0
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  bill_no text unique not null,
  supplier_bill_no text,
  date date not null default current_date,
  party_id uuid references public.parties(id),
  party_name text not null,
  subtotal_paise bigint not null default 0,
  discount_paise bigint not null default 0,
  gst_total_paise bigint not null default 0,
  round_off_paise bigint not null default 0,
  total_paise bigint not null default 0,
  payment_mode text not null check (payment_mode in ('cash','online','split','credit')),
  cash_amount_paise bigint not null default 0,
  online_amount_paise bigint not null default 0,
  credit_amount_paise bigint not null default 0,
  paid_paise bigint not null default 0,
  balance_paise bigint not null default 0,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id)
);

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  item_id uuid not null references public.items(id),
  item_name text not null,
  unit text not null,
  location_id uuid not null references public.locations(id),
  quantity numeric(14,3) not null check (quantity > 0),
  rate_paise bigint not null check (rate_paise >= 0),
  discount_paise bigint not null default 0,
  gst_percent numeric(5,2) not null default 0,
  taxable_paise bigint not null default 0,
  gst_paise bigint not null default 0,
  line_total_paise bigint not null default 0
);

create table if not exists public.sale_returns (
  id uuid primary key default gen_random_uuid(),
  note_no text unique not null,
  original_sale_id uuid not null references public.sales(id),
  party_id uuid references public.parties(id),
  party_name text not null,
  date date not null default current_date,
  total_paise bigint not null default 0,
  reason text not null,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.sale_return_items (
  id uuid primary key default gen_random_uuid(),
  sale_return_id uuid not null references public.sale_returns(id) on delete cascade,
  item_id uuid not null references public.items(id),
  location_id uuid not null references public.locations(id),
  quantity numeric(14,3) not null check (quantity > 0),
  line_total_paise bigint not null default 0
);

create table if not exists public.purchase_returns (
  id uuid primary key default gen_random_uuid(),
  note_no text unique not null,
  original_purchase_id uuid not null references public.purchases(id),
  party_id uuid references public.parties(id),
  party_name text not null,
  date date not null default current_date,
  total_paise bigint not null default 0,
  reason text not null,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.purchase_return_items (
  id uuid primary key default gen_random_uuid(),
  purchase_return_id uuid not null references public.purchase_returns(id) on delete cascade,
  item_id uuid not null references public.items(id),
  location_id uuid not null references public.locations(id),
  quantity numeric(14,3) not null check (quantity > 0),
  line_total_paise bigint not null default 0
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_no text unique not null,
  party_id uuid references public.parties(id),
  party_name text not null,
  party_mobile text not null,
  address text not null,
  total_paise bigint not null default 0,
  advance_paise bigint not null default 0,
  balance_paise bigint not null default 0,
  booking_date date not null default current_date,
  expected_delivery_date date not null,
  status text not null default 'booked' check (status in ('booked','delivered','cancelled')),
  converted_sale_id uuid references public.sales(id),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  item_id uuid not null references public.items(id),
  item_name text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  rate_paise bigint not null default 0,
  line_total_paise bigint not null default 0
);
