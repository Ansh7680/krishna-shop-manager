-- 0001_init_core_auth_rls.sql
-- KRISHNA TRADERS & KRISHNA INTERIOR – Core Auth, Profiles, Permissions, Shop Profile, Audit

create extension if not exists "pgcrypto";

create type public.user_role as enum ('owner', 'manager', 'accountant', 'staff');
create type public.permission_action as enum ('none', 'view', 'add', 'edit', 'delete');
create type public.language_code as enum ('en', 'hi', 'gu');

-- Utility: updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- User profiles linked to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  email text unique not null,
  full_name text not null,
  phone text,
  role public.user_role not null default 'staff',
  language public.language_code not null default 'en',
  active boolean not null default true,
  can_view_owner_contact boolean not null default false,
  session_timeout_minutes integer not null default 30,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid,
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

-- Per-user, per-module permission matrix
create table if not exists public.roles_permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  module text not null,
  action public.permission_action not null default 'none',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, module)
);

-- Item-level / category-level access control for Staff & restricted roles
create table if not exists public.user_item_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid,
  category_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id)
);

-- Shop Profile (single active record managed by Owner)
create table if not exists public.shop_profile (
  id uuid primary key default gen_random_uuid(),
  shop_name_primary text not null default 'KRISHNA TRADERS',
  shop_name_secondary text not null default 'KRISHNA INTERIOR',
  gst_number text not null default '',
  address text not null default '',
  phone text not null default '',
  email text not null default 'anshmistry10608@gmail.com',
  upi_id text not null default '',
  owner_name text not null default 'Ansh Mistry',
  owner_mobile text not null default '',
  bill_terms text not null default '',
  extra_instructions text not null default '',
  logo_url text not null default '',
  bill_prefix text not null default 'KT',
  payment_provider text not null default 'razorpay' check (payment_provider in ('razorpay', 'cashfree')),
  reminder_mode text not null default 'manual' check (reminder_mode in ('manual', 'twilio')),
  daily_report_time text not null default '20:00',
  daily_report_whatsapp text not null default '',
  gmail_filter_keywords text not null default 'Krishna Traders, Krishna Interior, wage, salary, invoice',
  gmail_filter_senders text not null default '',
  session_timeout_minutes integer not null default 30,
  updated_at timestamptz not null default timezone('utc', now())
);

-- Login history
create table if not exists public.login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id),
  email text not null,
  role public.user_role,
  device text,
  ip_address text,
  status text not null default 'success',
  created_at timestamptz not null default timezone('utc', now())
);

-- Immutable Audit Log
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  user_email text,
  action text not null,
  module text not null,
  record_id text,
  record_label text,
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- Helper: action rank for permission comparison
create or replace function public.permission_rank(a public.permission_action)
returns integer language sql immutable as $$
  select case a
    when 'none' then 0
    when 'view' then 1
    when 'add' then 2
    when 'edit' then 3
    when 'delete' then 4
  end;
$$;

-- Helper: Is current user the active Owner?
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'owner'
      and active = true
      and deleted_at is null
  );
$$;

-- Helper: Does current user have at least `min_action` on `module_name`?
create or replace function public.has_permission(module_name text, min_action public.permission_action)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner() or exists (
    select 1
    from public.profiles p
    join public.roles_permissions rp on rp.user_id = p.id
    where p.id = auth.uid()
      and p.active = true
      and p.deleted_at is null
      and rp.module = module_name
      and public.permission_rank(rp.action) >= public.permission_rank(min_action)
  );
$$;

-- Helper: Generic audit trigger
create or replace function public.write_audit_log()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor_email text;
begin
  select email into actor_email from public.profiles where id = auth.uid();
  insert into public.audit_log (user_id, user_email, action, module, record_id, old_value, new_value)
  values (
    auth.uid(),
    coalesce(actor_email, 'system'),
    tg_op,
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then old.id::text else new.id::text end), ''),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
