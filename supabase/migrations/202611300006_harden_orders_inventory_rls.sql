-- Sellory Phase 8.1: Harden Direct PostgREST/RLS Access to Orders, Inventory, and Product Stock
-- Makes orders, order_items, and inventory_movements RPC-only for writes,
-- protects products.stock_quantity from direct table edits, prevents unsafe hard product deletion,
-- verifies target RPC signatures against pg_proc, and revokes default PUBLIC/anon grants.

-- ---------------------------------------------------------------------------
-- 1. Orders, Order Items, and Inventory Movements: Enforce RPC-Only Writes
-- ---------------------------------------------------------------------------

drop policy if exists "orders_insert_member" on public.orders;
drop policy if exists "orders_update_member" on public.orders;
drop policy if exists "orders_delete_owner_or_admin" on public.orders;

drop policy if exists "order_items_insert_member" on public.order_items;
drop policy if exists "order_items_update_member" on public.order_items;
drop policy if exists "order_items_delete_owner_or_admin" on public.order_items;

drop policy if exists "inventory_movements_insert_member" on public.inventory_movements;

revoke insert, update, delete on table public.orders from public, anon, authenticated;
revoke insert, update, delete on table public.order_items from public, anon, authenticated;
revoke insert, update, delete on table public.inventory_movements from public, anon, authenticated;

revoke select on table public.orders from public, anon;
revoke select on table public.order_items from public, anon;
revoke select on table public.inventory_movements from public, anon;

grant select on table public.orders to authenticated;
grant select on table public.order_items to authenticated;
grant select on table public.inventory_movements to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Products: Protect stock_quantity and Business Ownership From Direct Edits
-- Preserves product creation (default stock_quantity = 0), metadata updates,
-- category reassignment, and low_stock_threshold updates.
-- ---------------------------------------------------------------------------

revoke all on table public.products from public, anon, authenticated;

grant select, delete on table public.products to authenticated;

grant insert (
  business_id,
  category_id,
  name,
  sku,
  description,
  price,
  cost_price,
  low_stock_threshold,
  image_url,
  is_active
) on table public.products to authenticated;

grant update (
  category_id,
  name,
  sku,
  description,
  price,
  cost_price,
  low_stock_threshold,
  image_url,
  is_active
) on table public.products to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Products: Prevent Unsafe Hard Deletion With Order or Ledger History
-- Unused draft products (0 stock, 0 movements, 0 order_items) and parent
-- business cascades may still be deleted; products with history must be
-- deactivated (is_active = false) instead.
-- ---------------------------------------------------------------------------

create or replace function public.prevent_unsafe_product_delete()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  -- Allow cascading deletes when the owning business itself has been deleted.
  -- In PostgreSQL ON DELETE CASCADE, the parent businesses row is removed before
  -- child FK cascade triggers invoke this BEFORE DELETE trigger on products.
  if not exists (
    select 1
    from public.businesses b
    where b.id = old.business_id
  ) then
    return old;
  end if;

  if old.stock_quantity <> 0 then
    raise exception 'Cannot delete product with remaining stock (%). Adjust stock to 0 or deactivate the product instead.', old.stock_quantity;
  end if;

  if exists (
    select 1
    from public.inventory_movements im
    where im.product_id = old.id
      and im.business_id = old.business_id
  ) then
    raise exception 'Cannot delete product with inventory movement history. Deactivate the product instead.';
  end if;

  if exists (
    select 1
    from public.order_items oi
    where oi.product_id = old.id
      and oi.business_id = old.business_id
  ) then
    raise exception 'Cannot delete product referenced by order items. Deactivate the product instead.';
  end if;

  return old;
end;
$$;

drop trigger if exists trg_products_prevent_unsafe_delete on public.products;

create trigger trg_products_prevent_unsafe_delete
  before delete on public.products
  for each row execute function public.prevent_unsafe_product_delete();

-- ---------------------------------------------------------------------------
-- 4. Functions: Verify Signatures Against pg_proc and Harden Execution Grants
-- ---------------------------------------------------------------------------

do $$
declare
  v_expected record;
  v_fn record;
  v_match_count integer;
begin
  for v_expected in
    select *
    from (
      values
        ('is_business_member', 'uuid'),
        ('has_business_role', 'uuid, text[]'),
        ('create_business_with_owner', 'text, text, text, text, text, text, text, text, text'),
        ('adjust_inventory_stock', 'uuid, uuid, integer, text, text'),
        ('create_order_with_items', 'uuid, uuid, text, jsonb, numeric, numeric, numeric, text'),
        ('create_invoice_for_order', 'uuid, uuid, date, text, boolean'),
        ('record_payment_transaction', 'uuid, uuid, numeric, text, text, text, timestamp with time zone, text'),
        ('update_order_status', 'uuid, uuid, text'),
        ('cancel_order_with_restock', 'uuid, uuid, text')
    ) as t(fn_name, expected_arg_types)
  loop
    select count(*)
    into v_match_count
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = v_expected.fn_name
      and pg_catalog.oidvectortypes(p.proargtypes) = v_expected.expected_arg_types;

    if v_match_count <> 1 then
      raise exception 'Expected exact function signature public.%(%) in pg_proc (found %)',
        v_expected.fn_name, v_expected.expected_arg_types, v_match_count;
    end if;

    -- Revoke PUBLIC/anon across every overload of this function name if any legacy signature exists,
    -- and grant authenticated only on the verified expected signature.
    for v_fn in
      select
        p.oid::regprocedure as regproc,
        pg_catalog.oidvectortypes(p.proargtypes) as arg_types
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = v_expected.fn_name
    loop
      execute format('revoke all on function %s from public, anon', v_fn.regproc);
      if v_fn.arg_types = v_expected.expected_arg_types then
        execute format('grant execute on function %s to authenticated', v_fn.regproc);
      end if;
    end loop;
  end loop;

  -- Trigger functions do not require PUBLIC, anon, or authenticated EXECUTE privileges.
  for v_expected in
    select *
    from (
      values
        ('handle_new_user'),
        ('prevent_unsafe_product_delete')
    ) as trig(fn_name)
  loop
    select count(*)
    into v_match_count
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = v_expected.fn_name;

    if v_match_count <> 1 then
      raise exception 'Expected trigger function public.% in pg_proc (found %)',
        v_expected.fn_name, v_match_count;
    end if;

    for v_fn in
      select p.oid::regprocedure as regproc
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = v_expected.fn_name
    loop
      execute format('revoke all on function %s from public, anon, authenticated', v_fn.regproc);
    end loop;
  end loop;
end;
$$;
