-- 0002_inventory_catalogue.sql
-- Locations, Categories, Items, Item Photos, Stock Movements (ledger), Transfers, Catalogue Links

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  address text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id)
);

create table if not exists public.item_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text unique,
  category_id uuid references public.item_categories(id),
  unit text not null default 'piece',
  purchase_price_paise bigint not null default 0 check (purchase_price_paise >= 0),
  selling_price_paise bigint not null default 0 check (selling_price_paise >= 0),
  opening_stock numeric(14,3) not null default 0,
  min_stock_alert numeric(14,3) not null default 0,
  hsn_code text not null default '',
  gst_percent numeric(5,2) not null default 0,
  show_in_catalogue boolean not null default true,
  description text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id)
);

create trigger trg_items_updated_at before update on public.items
for each row execute function public.touch_updated_at();

create table if not exists public.item_photos (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  storage_path text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id)
);

-- Derived stock balance per item & location (updated strictly by triggers on stock_movements)
create table if not exists public.item_location_stock (
  item_id uuid not null references public.items(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  quantity numeric(14,3) not null default 0,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (item_id, location_id)
);

-- Immutable stock movements table
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id),
  location_id uuid not null references public.locations(id),
  movement_type text not null check (movement_type in (
    'opening','purchase','sale','transfer_in','transfer_out','adjustment','sale_return','purchase_return'
  )),
  quantity numeric(14,3) not null,
  reference_type text,
  reference_id uuid,
  reference_no text,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create or replace function public.apply_stock_movement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.item_location_stock (item_id, location_id, quantity, updated_at)
  values (new.item_id, new.location_id, new.quantity, timezone('utc', now()))
  on conflict (item_id, location_id)
  do update set
    quantity = public.item_location_stock.quantity + new.quantity,
    updated_at = timezone('utc', now());
  return new;
end;
$$;

create trigger trg_stock_movement_apply after insert on public.stock_movements
for each row execute function public.apply_stock_movement();

create table if not exists public.stock_transfers (
  id uuid primary key default gen_random_uuid(),
  transfer_no text unique not null,
  item_id uuid not null references public.items(id),
  from_location_id uuid not null references public.locations(id),
  to_location_id uuid not null references public.locations(id),
  quantity numeric(14,3) not null check (quantity > 0),
  date date not null default current_date,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.catalogue_links (
  id uuid primary key default gen_random_uuid(),
  token text unique not null,
  title text not null,
  show_prices boolean not null default true,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);
