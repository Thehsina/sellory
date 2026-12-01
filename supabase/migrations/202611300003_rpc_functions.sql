-- Sellory Phase 2: Atomic Transactional RPC Functions
-- Every RPC verifies auth.uid() and tenant membership before mutating data.

-- ---------------------------------------------------------------------------
-- 1. Create Business + Owner Membership Atomically
-- ---------------------------------------------------------------------------

create or replace function public.create_business_with_owner(
  p_name text,
  p_slug text,
  p_currency text default 'USD',
  p_timezone text default 'UTC',
  p_phone text default null,
  p_email text default null,
  p_address text default null
)
returns public.businesses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_business public.businesses;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.businesses (
    name,
    slug,
    currency,
    timezone,
    phone,
    email,
    address,
    created_by
  )
  values (
    trim(p_name),
    lower(trim(p_slug)),
    upper(trim(p_currency)),
    trim(p_timezone),
    nullif(trim(p_phone), ''),
    nullif(trim(p_email), ''),
    nullif(trim(p_address), ''),
    v_user_id
  )
  returning * into v_business;

  insert into public.business_members (business_id, user_id, role, status)
  values (v_business.id, v_user_id, 'owner', 'active');

  return v_business;
end;
$$;

revoke all on function public.create_business_with_owner(text, text, text, text, text, text, text) from public;
grant execute on function public.create_business_with_owner(text, text, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Adjust Inventory Stock Atomically
-- ---------------------------------------------------------------------------

create or replace function public.adjust_inventory_stock(
  p_business_id uuid,
  p_product_id uuid,
  p_quantity_change integer,
  p_movement_type text,
  p_notes text default null
)
returns public.inventory_movements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_product public.products;
  v_new_stock integer;
  v_movement public.inventory_movements;
begin
  if v_user_id is null or not public.is_business_member(p_business_id) then
    raise exception 'Access denied for this business';
  end if;

  if p_movement_type not in ('initial', 'restock', 'adjustment', 'return') then
    raise exception 'Invalid manual movement type: %', p_movement_type;
  end if;

  if p_quantity_change = 0 then
    raise exception 'Quantity change cannot be zero';
  end if;

  select *
  into v_product
  from public.products
  where id = p_product_id
    and business_id = p_business_id
  for update;

  if not found then
    raise exception 'Product not found in this business';
  end if;

  v_new_stock := v_product.stock_quantity + p_quantity_change;
  if v_new_stock < 0 then
    raise exception 'Insufficient stock for product "%": current %, change %',
      v_product.name, v_product.stock_quantity, p_quantity_change;
  end if;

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
    notes,
    created_by
  )
  values (
    p_business_id,
    v_product.id,
    p_movement_type,
    p_quantity_change,
    v_new_stock,
    'manual',
    nullif(trim(p_notes), ''),
    v_user_id
  )
  returning * into v_movement;

  return v_movement;
end;
$$;

revoke all on function public.adjust_inventory_stock(uuid, uuid, integer, text, text) from public;
grant execute on function public.adjust_inventory_stock(uuid, uuid, integer, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Create Order With Items + Deduct Stock Atomically
-- p_items JSONB format: [{"product_id": "uuid", "quantity": 2}, ...]
-- ---------------------------------------------------------------------------

create or replace function public.create_order_with_items(
  p_business_id uuid,
  p_customer_id uuid default null,
  p_channel text default 'instagram',
  p_items jsonb default '[]'::jsonb,
  p_discount_amount numeric default 0,
  p_tax_amount numeric default 0,
  p_shipping_fee numeric default 0,
  p_notes text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_business public.businesses;
  v_order public.orders;
  v_order_number text;
  v_subtotal numeric(12, 2) := 0;
  v_total numeric(12, 2);
  v_item record;
  v_product public.products;
  v_new_stock integer;
begin
  if v_user_id is null or not public.is_business_member(p_business_id) then
    raise exception 'Access denied for this business';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  if p_discount_amount < 0 or p_tax_amount < 0 or p_shipping_fee < 0 then
    raise exception 'Discount, tax, and shipping amounts must be non-negative';
  end if;

  if p_customer_id is not null then
    perform 1
    from public.customers
    where id = p_customer_id
      and business_id = p_business_id;

    if not found then
      raise exception 'Customer does not belong to this business';
    end if;
  end if;

  -- Lock business row to generate sequential order number safely
  select *
  into v_business
  from public.businesses
  where id = p_business_id
  for update;

  v_order_number := v_business.order_prefix || '-' || lpad(v_business.next_order_number::text, 4, '0');

  update public.businesses
  set next_order_number = v_business.next_order_number + 1
  where id = p_business_id;

  -- Insert order shell first (totals updated once items are locked and summed)
  insert into public.orders (
    business_id,
    customer_id,
    order_number,
    channel,
    status,
    payment_status,
    subtotal,
    discount_amount,
    tax_amount,
    shipping_fee,
    total_amount,
    notes,
    created_by
  )
  values (
    p_business_id,
    p_customer_id,
    v_order_number,
    p_channel,
    'pending',
    'unpaid',
    0,
    p_discount_amount,
    p_tax_amount,
    p_shipping_fee,
    0,
    nullif(trim(p_notes), ''),
    v_user_id
  )
  returning * into v_order;

  -- Aggregate duplicate product_ids and sort deterministically to avoid deadlocks
  for v_item in
    select
      (elem ->> 'product_id')::uuid as product_id,
      sum((elem ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by (elem ->> 'product_id')::uuid
    order by (elem ->> 'product_id')::uuid
  loop
    if v_item.quantity <= 0 then
      raise exception 'Item quantity must be greater than zero';
    end if;

    select *
    into v_product
    from public.products
    where id = v_item.product_id
      and business_id = p_business_id
    for update;

    if not found then
      raise exception 'Product % not found in this business', v_item.product_id;
    end if;

    if not v_product.is_active then
      raise exception 'Product "%" is inactive and cannot be ordered', v_product.name;
    end if;

    v_new_stock := v_product.stock_quantity - v_item.quantity;
    if v_new_stock < 0 then
      raise exception 'Insufficient stock for "%": available %, requested %',
        v_product.name, v_product.stock_quantity, v_item.quantity;
    end if;

    update public.products
    set stock_quantity = v_new_stock
    where id = v_product.id
      and business_id = p_business_id;

    insert into public.order_items (
      business_id,
      order_id,
      product_id,
      product_name,
      sku,
      quantity,
      unit_price,
      line_total
    )
    values (
      p_business_id,
      v_order.id,
      v_product.id,
      v_product.name,
      v_product.sku,
      v_item.quantity,
      v_product.price,
      round(v_product.price * v_item.quantity, 2)
    );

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
      'sale',
      -v_item.quantity,
      v_new_stock,
      'order',
      v_order.id,
      'Order ' || v_order_number,
      v_user_id
    );

    v_subtotal := v_subtotal + round(v_product.price * v_item.quantity, 2);
  end loop;

  v_total := greatest(0, v_subtotal - p_discount_amount + p_tax_amount + p_shipping_fee);

  update public.orders
  set
    subtotal = v_subtotal,
    total_amount = v_total
  where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.create_order_with_items(uuid, uuid, text, jsonb, numeric, numeric, numeric, text) from public;
grant execute on function public.create_order_with_items(uuid, uuid, text, jsonb, numeric, numeric, numeric, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Generate Invoice From Order Atomically
-- ---------------------------------------------------------------------------

create or replace function public.create_invoice_for_order(
  p_business_id uuid,
  p_order_id uuid,
  p_due_date date default null,
  p_notes text default null,
  p_issue_immediately boolean default true
)
returns public.invoices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_business public.businesses;
  v_order public.orders;
  v_invoice public.invoices;
  v_invoice_number text;
  v_paid_total numeric(12, 2);
  v_status text;
begin
  if v_user_id is null or not public.is_business_member(p_business_id) then
    raise exception 'Access denied for this business';
  end if;

  select *
  into v_business
  from public.businesses
  where id = p_business_id
  for update;

  select *
  into v_order
  from public.orders
  where id = p_order_id
    and business_id = p_business_id
  for update;

  if not found then
    raise exception 'Order not found in this business';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'Cannot generate an invoice for a cancelled order';
  end if;

  perform 1
  from public.invoices
  where order_id = p_order_id
    and business_id = p_business_id
    and status <> 'void';

  if found then
    raise exception 'An active invoice already exists for this order';
  end if;

  select coalesce(sum(amount), 0)
  into v_paid_total
  from public.payments
  where order_id = p_order_id
    and business_id = p_business_id
    and status = 'completed';

  if not p_issue_immediately then
    v_status := 'draft';
  elsif v_paid_total >= v_order.total_amount and v_order.total_amount > 0 then
    v_status := 'paid';
  elsif v_paid_total > 0 then
    v_status := 'partially_paid';
  else
    v_status := 'issued';
  end if;

  v_invoice_number := v_business.invoice_prefix || '-' || lpad(v_business.next_invoice_number::text, 4, '0');

  update public.businesses
  set next_invoice_number = v_business.next_invoice_number + 1
  where id = p_business_id;

  insert into public.invoices (
    business_id,
    order_id,
    customer_id,
    invoice_number,
    status,
    issue_date,
    due_date,
    subtotal,
    discount_amount,
    tax_amount,
    shipping_fee,
    total_amount,
    amount_paid,
    notes
  )
  values (
    p_business_id,
    v_order.id,
    v_order.customer_id,
    v_invoice_number,
    v_status,
    current_date,
    p_due_date,
    v_order.subtotal,
    v_order.discount_amount,
    v_order.tax_amount,
    v_order.shipping_fee,
    v_order.total_amount,
    v_paid_total,
    nullif(trim(p_notes), '')
  )
  returning * into v_invoice;

  -- Link any existing unlinked payments on this order to the new invoice
  update public.payments
  set invoice_id = v_invoice.id
  where order_id = v_order.id
    and business_id = p_business_id
    and invoice_id is null;

  return v_invoice;
end;
$$;

revoke all on function public.create_invoice_for_order(uuid, uuid, date, text, boolean) from public;
grant execute on function public.create_invoice_for_order(uuid, uuid, date, text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Record Payment & Sync Order + Invoice Statuses Atomically
-- ---------------------------------------------------------------------------

create or replace function public.record_payment_transaction(
  p_business_id uuid,
  p_order_id uuid,
  p_amount numeric,
  p_method text,
  p_status text default 'completed',
  p_reference text default null,
  p_paid_at timestamptz default timezone('utc', now()),
  p_notes text default null
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_invoice public.invoices;
  v_payment public.payments;
  v_paid_total numeric(12, 2);
  v_refunded_total numeric(12, 2);
  v_next_payment_status text;
  v_next_invoice_status text;
begin
  if v_user_id is null or not public.is_business_member(p_business_id) then
    raise exception 'Access denied for this business';
  end if;

  if p_amount <= 0 then
    raise exception 'Payment amount must be greater than zero';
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

  select *
  into v_invoice
  from public.invoices
  where order_id = p_order_id
    and business_id = p_business_id
    and status <> 'void'
  for update;

  insert into public.payments (
    business_id,
    order_id,
    invoice_id,
    amount,
    method,
    status,
    reference,
    paid_at,
    notes,
    recorded_by
  )
  values (
    p_business_id,
    v_order.id,
    v_invoice.id,
    round(p_amount, 2),
    p_method,
    p_status,
    nullif(trim(p_reference), ''),
    coalesce(p_paid_at, timezone('utc', now())),
    nullif(trim(p_notes), ''),
    v_user_id
  )
  returning * into v_payment;

  select
    coalesce(sum(amount) filter (where status = 'completed'), 0),
    coalesce(sum(amount) filter (where status = 'refunded'), 0)
  into v_paid_total, v_refunded_total
  from public.payments
  where order_id = v_order.id
    and business_id = p_business_id;

  if v_refunded_total > 0 and v_paid_total = 0 then
    v_next_payment_status := 'refunded';
  elsif v_paid_total >= v_order.total_amount and v_order.total_amount > 0 then
    v_next_payment_status := 'paid';
  elsif v_paid_total > 0 then
    v_next_payment_status := 'partially_paid';
  else
    v_next_payment_status := 'unpaid';
  end if;

  update public.orders
  set payment_status = v_next_payment_status
  where id = v_order.id;

  if v_invoice.id is not null then
    if v_invoice.status = 'draft' and v_paid_total = 0 then
      v_next_invoice_status := 'draft';
    elsif v_paid_total >= v_invoice.total_amount and v_invoice.total_amount > 0 then
      v_next_invoice_status := 'paid';
    elsif v_paid_total > 0 then
      v_next_invoice_status := 'partially_paid';
    else
      v_next_invoice_status := 'issued';
    end if;

    update public.invoices
    set
      amount_paid = v_paid_total,
      status = v_next_invoice_status
    where id = v_invoice.id;
  end if;

  return v_payment;
end;
$$;

revoke all on function public.record_payment_transaction(uuid, uuid, numeric, text, text, text, timestamptz, text) from public;
grant execute on function public.record_payment_transaction(uuid, uuid, numeric, text, text, text, timestamptz, text) to authenticated;
