-- Sellory Phase 2: Initial Multi-Tenant PostgreSQL Schema
-- Ensures strict business_id isolation, composite tenant-safe foreign keys, and audit timestamps.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Trigger Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Businesses (Tenant Root)
-- ---------------------------------------------------------------------------

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  currency text not null default 'USD' check (char_length(currency) = 3),
  timezone text not null default 'UTC',
  phone text,
  email text,
  address text,
  logo_url text,
  order_prefix text not null default 'ORD',
  next_order_number integer not null default 1 check (next_order_number >= 1),
  invoice_prefix text not null default 'INV',
  next_invoice_number integer not null default 1 check (next_invoice_number >= 1),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_businesses_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Business Members (Multi-Tenant Membership & Roles)
-- ---------------------------------------------------------------------------

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'staff')),
  status text not null default 'active' check (status in ('active', 'invited', 'disabled')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (business_id, user_id)
);

create index idx_business_members_user_status
  on public.business_members (user_id, status);

create index idx_business_members_business_status
  on public.business_members (business_id, status);

create trigger trg_business_members_updated_at
  before update on public.business_members
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Product Categories
-- ---------------------------------------------------------------------------

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1),
  description text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, business_id)
);

create unique index idx_product_categories_business_lower_name
  on public.product_categories (business_id, lower(name));

create trigger trg_product_categories_updated_at
  before update on public.product_categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Products
-- ---------------------------------------------------------------------------

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(trim(name)) >= 1),
  sku text,
  description text,
  price numeric(12, 2) not null check (price >= 0),
  cost_price numeric(12, 2) check (cost_price is null or cost_price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, business_id),
  foreign key (category_id, business_id)
    references public.product_categories (id, business_id)
    on delete set null (category_id)
);

create unique index idx_products_business_sku
  on public.products (business_id, sku)
  where sku is not null and sku <> '';

create index idx_products_business_active
  on public.products (business_id, is_active);

create index idx_products_business_category
  on public.products (business_id, category_id);

create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Inventory Movements (Immutable Stock Audit Ledger)
-- ---------------------------------------------------------------------------

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  product_id uuid not null,
  movement_type text not null check (
    movement_type in ('initial', 'restock', 'sale', 'adjustment', 'return')
  ),
  quantity_change integer not null check (quantity_change <> 0),
  stock_after integer not null check (stock_after >= 0),
  reference_type text check (reference_type in ('order', 'manual')),
  reference_id uuid,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (product_id, business_id)
    references public.products (id, business_id)
    on delete cascade
);

create index idx_inventory_movements_business_product_created
  on public.inventory_movements (business_id, product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 7. Customers
-- ---------------------------------------------------------------------------

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1),
  email text,
  phone text,
  instagram_handle text,
  whatsapp_number text,
  address text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, business_id)
);

create index idx_customers_business_name
  on public.customers (business_id, name);

create index idx_customers_business_phone
  on public.customers (business_id, phone)
  where phone is not null;

create index idx_customers_business_instagram
  on public.customers (business_id, instagram_handle)
  where instagram_handle is not null;

create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Orders
-- ---------------------------------------------------------------------------

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid,
  order_number text not null,
  channel text not null default 'instagram' check (
    channel in ('instagram', 'whatsapp', 'website', 'in_person', 'other')
  ),
  status text not null default 'pending' check (
    status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')
  ),
  payment_status text not null default 'unpaid' check (
    payment_status in ('unpaid', 'partially_paid', 'paid', 'refunded')
  ),
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(12, 2) not null default 0 check (tax_amount >= 0),
  shipping_fee numeric(12, 2) not null default 0 check (shipping_fee >= 0),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  notes text,
  ordered_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, business_id),
  unique (business_id, order_number),
  foreign key (customer_id, business_id)
    references public.customers (id, business_id)
    on delete set null (customer_id)
);

create index idx_orders_business_ordered_at
  on public.orders (business_id, ordered_at desc);

create index idx_orders_business_status
  on public.orders (business_id, status);

create index idx_orders_business_customer
  on public.orders (business_id, customer_id);

create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 9. Order Items
-- ---------------------------------------------------------------------------

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  order_id uuid not null,
  product_id uuid,
  product_name text not null,
  sku text,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (order_id, business_id)
    references public.orders (id, business_id)
    on delete cascade,
  foreign key (product_id, business_id)
    references public.products (id, business_id)
    on delete set null (product_id)
);

create index idx_order_items_order
  on public.order_items (order_id);

create index idx_order_items_business_product
  on public.order_items (business_id, product_id);

-- ---------------------------------------------------------------------------
-- 10. Invoices
-- ---------------------------------------------------------------------------

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  order_id uuid not null,
  customer_id uuid,
  invoice_number text not null,
  status text not null default 'issued' check (
    status in ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void')
  ),
  issue_date date not null default current_date,
  due_date date,
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(12, 2) not null default 0 check (tax_amount >= 0),
  shipping_fee numeric(12, 2) not null default 0 check (shipping_fee >= 0),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, business_id),
  unique (business_id, invoice_number),
  foreign key (order_id, business_id)
    references public.orders (id, business_id)
    on delete restrict,
  foreign key (customer_id, business_id)
    references public.customers (id, business_id)
    on delete set null (customer_id)
);

create unique index idx_invoices_one_active_per_order
  on public.invoices (order_id)
  where status <> 'void';

create index idx_invoices_business_issue_date
  on public.invoices (business_id, issue_date desc);

create trigger trg_invoices_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 11. Payments
-- ---------------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  order_id uuid not null,
  invoice_id uuid,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null check (
    method in ('cash', 'bank_transfer', 'card', 'mobile_wallet', 'payment_link', 'other')
  ),
  status text not null default 'completed' check (
    status in ('pending', 'completed', 'failed', 'refunded')
  ),
  reference text,
  paid_at timestamptz not null default timezone('utc', now()),
  notes text,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  foreign key (order_id, business_id)
    references public.orders (id, business_id)
    on delete cascade,
  foreign key (invoice_id, business_id)
    references public.invoices (id, business_id)
    on delete set null (invoice_id)
);

create index idx_payments_business_paid_at
  on public.payments (business_id, paid_at desc);

create index idx_payments_order
  on public.payments (order_id);

create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();
