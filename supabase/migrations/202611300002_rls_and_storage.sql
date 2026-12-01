-- Sellory Phase 2: Row Level Security (RLS) Policies & Supabase Storage Isolation

-- ---------------------------------------------------------------------------
-- Membership & Role Helper Functions
-- ---------------------------------------------------------------------------

create or replace function public.is_business_member(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members bm
    where bm.business_id = target_business_id
      and bm.user_id = auth.uid()
      and bm.status = 'active'
  );
$$;

create or replace function public.has_business_role(
  target_business_id uuid,
  allowed_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members bm
    where bm.business_id = target_business_id
      and bm.user_id = auth.uid()
      and bm.status = 'active'
      and bm.role = any (allowed_roles)
  );
$$;

revoke all on function public.is_business_member(uuid) from public;
grant execute on function public.is_business_member(uuid) to authenticated;

revoke all on function public.has_business_role(uuid, text[]) from public;
grant execute on function public.has_business_role(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS on all tables
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.product_categories enable row level security;
alter table public.products enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;

-- ---------------------------------------------------------------------------
-- Profiles Policies
-- ---------------------------------------------------------------------------

create policy "profiles_select_self_or_coworker"
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.business_members self_bm
      join public.business_members peer_bm
        on peer_bm.business_id = self_bm.business_id
      where self_bm.user_id = auth.uid()
        and self_bm.status = 'active'
        and peer_bm.user_id = profiles.id
    )
  );

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Businesses Policies
-- ---------------------------------------------------------------------------

create policy "businesses_select_member"
  on public.businesses
  for select
  to authenticated
  using (public.is_business_member(id));

create policy "businesses_insert_creator"
  on public.businesses
  for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "businesses_update_owner_or_admin"
  on public.businesses
  for update
  to authenticated
  using (public.has_business_role(id, array['owner', 'admin']))
  with check (public.has_business_role(id, array['owner', 'admin']));

create policy "businesses_delete_owner"
  on public.businesses
  for delete
  to authenticated
  using (public.has_business_role(id, array['owner']));

-- ---------------------------------------------------------------------------
-- Business Members Policies
-- ---------------------------------------------------------------------------

create policy "business_members_select_member"
  on public.business_members
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "business_members_insert_owner_or_admin"
  on public.business_members
  for insert
  to authenticated
  with check (public.has_business_role(business_id, array['owner', 'admin']));

create policy "business_members_update_owner_or_admin"
  on public.business_members
  for update
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']))
  with check (public.has_business_role(business_id, array['owner', 'admin']));

create policy "business_members_delete_owner_or_admin"
  on public.business_members
  for delete
  to authenticated
  using (
    public.has_business_role(business_id, array['owner', 'admin'])
    and role <> 'owner'
  );

-- ---------------------------------------------------------------------------
-- Product Categories Policies
-- ---------------------------------------------------------------------------

create policy "product_categories_select_member"
  on public.product_categories
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "product_categories_insert_member"
  on public.product_categories
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

create policy "product_categories_update_member"
  on public.product_categories
  for update
  to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

create policy "product_categories_delete_owner_or_admin"
  on public.product_categories
  for delete
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']));

-- ---------------------------------------------------------------------------
-- Products Policies
-- ---------------------------------------------------------------------------

create policy "products_select_member"
  on public.products
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "products_insert_member"
  on public.products
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

create policy "products_update_member"
  on public.products
  for update
  to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

create policy "products_delete_owner_or_admin"
  on public.products
  for delete
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']));

-- ---------------------------------------------------------------------------
-- Inventory Movements Policies (Append-Only Audit Ledger)
-- ---------------------------------------------------------------------------

create policy "inventory_movements_select_member"
  on public.inventory_movements
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "inventory_movements_insert_member"
  on public.inventory_movements
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

-- ---------------------------------------------------------------------------
-- Customers Policies
-- ---------------------------------------------------------------------------

create policy "customers_select_member"
  on public.customers
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "customers_insert_member"
  on public.customers
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

create policy "customers_update_member"
  on public.customers
  for update
  to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

create policy "customers_delete_owner_or_admin"
  on public.customers
  for delete
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']));

-- ---------------------------------------------------------------------------
-- Orders Policies
-- ---------------------------------------------------------------------------

create policy "orders_select_member"
  on public.orders
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "orders_insert_member"
  on public.orders
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

create policy "orders_update_member"
  on public.orders
  for update
  to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

create policy "orders_delete_owner_or_admin"
  on public.orders
  for delete
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']));

-- ---------------------------------------------------------------------------
-- Order Items Policies
-- ---------------------------------------------------------------------------

create policy "order_items_select_member"
  on public.order_items
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "order_items_insert_member"
  on public.order_items
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

create policy "order_items_update_member"
  on public.order_items
  for update
  to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

create policy "order_items_delete_owner_or_admin"
  on public.order_items
  for delete
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']));

-- ---------------------------------------------------------------------------
-- Invoices Policies
-- ---------------------------------------------------------------------------

create policy "invoices_select_member"
  on public.invoices
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "invoices_insert_member"
  on public.invoices
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

create policy "invoices_update_member"
  on public.invoices
  for update
  to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

create policy "invoices_delete_owner_or_admin"
  on public.invoices
  for delete
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']));

-- ---------------------------------------------------------------------------
-- Payments Policies
-- ---------------------------------------------------------------------------

create policy "payments_select_member"
  on public.payments
  for select
  to authenticated
  using (public.is_business_member(business_id));

create policy "payments_insert_member"
  on public.payments
  for insert
  to authenticated
  with check (public.is_business_member(business_id));

create policy "payments_update_owner_or_admin"
  on public.payments
  for update
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']))
  with check (public.has_business_role(business_id, array['owner', 'admin']));

create policy "payments_delete_owner_or_admin"
  on public.payments
  for delete
  to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']));

-- ---------------------------------------------------------------------------
-- Supabase Storage Bucket & Tenant-Scoped Object Policies
-- Path convention: {business_id}/products/{filename} or {business_id}/logos/{filename}
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sellory-assets',
  'sellory-assets',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

create policy "sellory_assets_insert_member"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'sellory-assets'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_business_member(((storage.foldername(name))[1])::uuid)
  );

create policy "sellory_assets_update_member"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'sellory-assets'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_business_member(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'sellory-assets'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_business_member(((storage.foldername(name))[1])::uuid)
  );

create policy "sellory_assets_delete_owner_or_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'sellory-assets'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.has_business_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin'])
  );
