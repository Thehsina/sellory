-- Sellory Phase 8: Hardened Order Status Transitions & Cancellation Stock Restoration

-- ---------------------------------------------------------------------------
-- 1. Forward Order Status Transitions (Strict State Machine)
-- ---------------------------------------------------------------------------

create or replace function public.update_order_status(
  p_business_id uuid,
  p_order_id uuid,
  p_next_status text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_status text := nullif(trim(p_next_status), '');
  v_order public.orders;
  v_allowed boolean := false;
begin
  if p_business_id is null or p_order_id is null then
    raise exception 'Business and order identifiers are required';
  end if;

  if v_user_id is null or not public.has_business_role(p_business_id, array['owner', 'admin', 'staff']) then
    raise exception 'Access denied for this business';
  end if;

  if v_clean_status is null
    or p_next_status <> v_clean_status
    or v_clean_status not in ('confirmed', 'processing', 'shipped', 'delivered') then
    raise exception 'Invalid target status: %', coalesce(p_next_status, 'NULL');
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
    and business_id = p_business_id
  for update;

  if not found then
    raise exception 'Order not found in this business';
  end if;

  if v_order.status is null then
    raise exception 'Order status is invalid';
  end if;

  if v_order.status = v_clean_status then
    raise exception 'Order is already in % status', v_clean_status;
  end if;

  if v_order.status in ('delivered', 'cancelled') then
    raise exception 'Cannot update status from terminal status %', v_order.status;
  end if;

  v_allowed := coalesce(
    case v_order.status
      when 'pending' then v_clean_status in ('confirmed', 'processing')
      when 'confirmed' then v_clean_status in ('processing', 'shipped')
      when 'processing' then v_clean_status in ('shipped', 'delivered')
      when 'shipped' then v_clean_status in ('delivered')
      else false
    end,
    false
  );

  if not coalesce(v_allowed, false) then
    raise exception 'Cannot transition order from % to %', v_order.status, v_clean_status;
  end if;

  update public.orders
  set status = v_clean_status
  where id = v_order.id
    and business_id = p_business_id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.update_order_status(uuid, uuid, text) from public, anon;
grant execute on function public.update_order_status(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Atomic Order Cancellation With Ledger-Verified Stock Restoration
-- ---------------------------------------------------------------------------

create or replace function public.cancel_order_with_restock(
  p_business_id uuid,
  p_order_id uuid,
  p_reason text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_item record;
  v_product public.products;
  v_sold_qty integer;
  v_returned_qty integer;
  v_restore_qty integer;
  v_new_stock integer;
  v_clean_reason text := nullif(trim(p_reason), '');
  v_note text;
begin
  if p_business_id is null or p_order_id is null then
    raise exception 'Business and order identifiers are required';
  end if;

  if v_user_id is null or not public.has_business_role(p_business_id, array['owner', 'admin']) then
    raise exception 'Only business owners and admins can cancel orders';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
    and business_id = p_business_id
  for update;

  if not found then
    raise exception 'Order not found in this business';
  end if;

  if v_order.status is null then
    raise exception 'Order status is invalid';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'Order is already cancelled';
  end if;

  if v_order.status not in ('pending', 'confirmed', 'processing') then
    raise exception 'Orders in % status cannot be cancelled', v_order.status;
  end if;

  if v_order.payment_status in ('paid', 'partially_paid') then
    raise exception 'Cannot cancel an order with recorded payments';
  end if;

  perform 1
  from public.payments p
  where p.order_id = v_order.id
    and p.business_id = p_business_id
    and p.status in ('pending', 'completed')
  for update;

  if found then
    raise exception 'Cannot cancel an order with pending or completed payments';
  end if;

  perform 1
  from public.invoices inv
  where inv.order_id = v_order.id
    and inv.business_id = p_business_id
    and (inv.status <> 'void' or inv.amount_paid > 0)
  for update;

  if found then
    raise exception 'Void the active invoice before cancelling this order';
  end if;

  if exists (
    select 1
    from public.order_items oi
    where oi.order_id = v_order.id
      and oi.business_id = p_business_id
      and oi.product_id is null
  ) then
    raise exception 'Cannot cancel order: one or more order items reference a missing or deleted product';
  end if;

  v_note := case
    when v_clean_reason is not null then 'Cancelled ' || v_order.order_number || ': ' || v_clean_reason
    else 'Cancelled ' || v_order.order_number
  end;

  -- Lock all referenced products deterministically to avoid deadlocks
  for v_item in
    with order_products as (
      select distinct oi.product_id
      from public.order_items oi
      where oi.order_id = v_order.id
        and oi.business_id = p_business_id
        and oi.product_id is not null
      union
      select distinct im.product_id
      from public.inventory_movements im
      where im.business_id = p_business_id
        and im.reference_type = 'order'
        and im.reference_id = v_order.id
        and im.movement_type in ('sale', 'return')
    )
    select op.product_id
    from order_products op
    order by op.product_id
  loop
    select *
    into v_product
    from public.products p
    where p.id = v_item.product_id
      and p.business_id = p_business_id
    for update;

    if not found then
      raise exception 'Cannot cancel order: referenced product % does not exist in this business', v_item.product_id;
    end if;

    -- Restore strictly the remaining unreturned quantity that was actually deducted for this order
    select
      coalesce(sum(-im.quantity_change) filter (where im.movement_type = 'sale' and im.quantity_change < 0), 0)::integer,
      coalesce(sum(im.quantity_change) filter (where im.movement_type = 'return' and im.quantity_change > 0), 0)::integer
    into v_sold_qty, v_returned_qty
    from public.inventory_movements im
    where im.business_id = p_business_id
      and im.reference_type = 'order'
      and im.reference_id = v_order.id
      and im.product_id = v_product.id;

    v_restore_qty := greatest(0, v_sold_qty - v_returned_qty);

    if v_restore_qty > 0 then
      v_new_stock := v_product.stock_quantity + v_restore_qty;

      update public.products
      set stock_quantity = v_new_stock
      where id = v_product.id
        and business_id = p_business_id;

      insert into public.inventory_movements (
        business_id,
        product_id,
        movement_type,
        quantity_change,
        stock_after,
        reference_type,
        reference_id,
        notes,
        created_by
      )
      values (
        p_business_id,
        v_product.id,
        'return',
        v_restore_qty,
        v_new_stock,
        'order',
        v_order.id,
        v_note,
        v_user_id
      );
    end if;
  end loop;

  update public.orders
  set
    status = 'cancelled',
    notes = case
      when v_clean_reason is null then v_order.notes
      when v_order.notes is null or trim(v_order.notes) = '' then 'Cancellation reason: ' || v_clean_reason
      else v_order.notes || E'\nCancellation reason: ' || v_clean_reason
    end
  where id = v_order.id
    and business_id = p_business_id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.cancel_order_with_restock(uuid, uuid, text) from public, anon;
grant execute on function public.cancel_order_with_restock(uuid, uuid, text) to authenticated;
