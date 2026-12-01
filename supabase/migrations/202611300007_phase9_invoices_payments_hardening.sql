-- Sellory Phase 9 (Stage 2A): Invoices & Payments Financial Hardening
-- 1. Adds payment idempotency support to prevent duplicate submissions.
-- 2. Hardens create_invoice_for_order & record_payment_transaction (NULL checks, overpayments,
--    cancelled orders, void/draft invoices, reserved pending balances, role permissions).
-- 3. Adds issue_invoice, void_invoice, and update_payment_status lifecycle RPCs.
-- 4. Enforces RPC-only writes on invoices and payments while preserving tenant-scoped SELECTs.

-- ---------------------------------------------------------------------------
-- 1. Schema Extension: Payment Idempotency Protection
-- ---------------------------------------------------------------------------

alter table public.payments
  add column if not exists idempotency_key text,
  add column if not exists idempotency_hash text;

create unique index if not exists idx_payments_business_idempotency
  on public.payments (business_id, idempotency_key)
  where idempotency_key is not null;

-- ---------------------------------------------------------------------------
-- 2. Internal Atomic Recalculation Helper (Not Callable Via PostgREST)
-- Precondition: caller holds FOR UPDATE locks on orders, invoices, and payments.
-- ---------------------------------------------------------------------------

create or replace function public._sync_order_and_invoice_payment_totals(
  p_business_id uuid,
  p_order_id uuid
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_order public.orders;
  v_invoice public.invoices;
  v_paid_total numeric(12, 2);
  v_refunded_total numeric(12, 2);
  v_next_payment_status text;
  v_next_invoice_status text;
begin
  select *
  into v_order
  from public.orders
  where id = p_order_id
    and business_id = p_business_id;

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

  select
    coalesce(sum(amount) filter (where status = 'completed'), 0)::numeric(12, 2),
    coalesce(sum(amount) filter (where status = 'refunded'), 0)::numeric(12, 2)
  into v_paid_total, v_refunded_total
  from public.payments
  where order_id = p_order_id
    and business_id = p_business_id;

  if v_paid_total >= v_order.total_amount and v_order.total_amount > 0 then
    v_next_payment_status := 'paid';
  elsif v_paid_total > 0 then
    v_next_payment_status := 'partially_paid';
  elsif v_refunded_total > 0 then
    v_next_payment_status := 'refunded';
  else
    v_next_payment_status := 'unpaid';
  end if;

  update public.orders
  set payment_status = v_next_payment_status
  where id = v_order.id
    and business_id = p_business_id;

  if v_invoice.id is not null and v_invoice.status <> 'draft' then
    if v_paid_total >= v_invoice.total_amount and v_invoice.total_amount > 0 then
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
    where id = v_invoice.id
      and business_id = p_business_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Create Invoice From Eligible Order Atomically
-- Allowed roles: owner, admin, staff
-- ---------------------------------------------------------------------------

drop function if exists public.create_invoice_for_order(uuid, uuid, date, text, boolean);

create or replace function public.create_invoice_for_order(
  p_business_id uuid,
  p_order_id uuid,
  p_issue_date date default null,
  p_due_date date default null,
  p_notes text default null,
  p_issue_immediately boolean default true
)
returns public.invoices
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_issue_date date := coalesce(p_issue_date, current_date);
  v_business public.businesses;
  v_order public.orders;
  v_invoice public.invoices;
  v_invoice_number text;
  v_paid_total numeric(12, 2);
  v_pending_total numeric(12, 2);
  v_status text;
begin
  if p_business_id is null or p_order_id is null or p_issue_immediately is null then
    raise exception 'Business ID, order ID, and issue flag are required';
  end if;

  if v_user_id is null or not public.has_business_role(p_business_id, array['owner', 'admin', 'staff']) then
    raise exception 'Access denied for this business';
  end if;

  if p_due_date is not null and p_due_date < v_issue_date then
    raise exception 'Due date (%) cannot be earlier than issue date (%)', p_due_date, v_issue_date;
  end if;

  -- Lock order: businesses -> orders -> invoices -> payments
  select *
  into v_business
  from public.businesses
  where id = p_business_id
  for update;

  if not found then
    raise exception 'Business not found';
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

  if v_order.status = 'cancelled' then
    raise exception 'Cannot generate an invoice for a cancelled order';
  end if;

  perform 1
  from public.invoices
  where order_id = p_order_id
    and business_id = p_business_id
    and status <> 'void'
  for update;

  if found then
    raise exception 'An active invoice already exists for this order';
  end if;

  perform 1
  from public.payments
  where order_id = p_order_id
    and business_id = p_business_id
  for update;

  select
    coalesce(sum(amount) filter (where status = 'completed'), 0)::numeric(12, 2),
    coalesce(sum(amount) filter (where status = 'pending'), 0)::numeric(12, 2)
  into v_paid_total, v_pending_total
  from public.payments
  where order_id = p_order_id
    and business_id = p_business_id;

  if not p_issue_immediately and (v_paid_total > 0 or v_pending_total > 0) then
    raise exception 'Cannot create a draft invoice for an order with pending or completed payments';
  end if;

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
    v_issue_date,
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

  -- Link any unassigned order-level payments to this invoice
  update public.payments
  set invoice_id = v_invoice.id
  where order_id = v_order.id
    and business_id = p_business_id
    and invoice_id is null;

  return v_invoice;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Issue Draft Invoice Atomically
-- Allowed roles: owner, admin, staff
-- ---------------------------------------------------------------------------

create or replace function public.issue_invoice(
  p_business_id uuid,
  p_invoice_id uuid
)
returns public.invoices
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_order public.orders;
  v_invoice public.invoices;
  v_paid_total numeric(12, 2);
  v_next_status text;
begin
  if p_business_id is null or p_invoice_id is null then
    raise exception 'Business ID and invoice ID are required';
  end if;

  if v_user_id is null or not public.has_business_role(p_business_id, array['owner', 'admin', 'staff']) then
    raise exception 'Access denied for this business';
  end if;

  select inv.order_id
  into v_order_id
  from public.invoices inv
  where inv.id = p_invoice_id
    and inv.business_id = p_business_id;

  if not found then
    raise exception 'Invoice not found in this business';
  end if;

  -- Lock order before invoice to keep lock order consistent across all RPCs
  select *
  into v_order
  from public.orders
  where id = v_order_id
    and business_id = p_business_id
  for update;

  select *
  into v_invoice
  from public.invoices
  where id = p_invoice_id
    and business_id = p_business_id
  for update;

  if v_order.status = 'cancelled' then
    raise exception 'Cannot issue an invoice for a cancelled order';
  end if;

  if v_invoice.status <> 'draft' then
    raise exception 'Only draft invoices can be issued (current status: %)', v_invoice.status;
  end if;

  perform 1
  from public.payments
  where order_id = v_order.id
    and business_id = p_business_id
  for update;

  update public.payments
  set invoice_id = v_invoice.id
  where order_id = v_order.id
    and business_id = p_business_id
    and invoice_id is null;

  select coalesce(sum(amount) filter (where status = 'completed'), 0)::numeric(12, 2)
  into v_paid_total
  from public.payments
  where order_id = v_order.id
    and business_id = p_business_id;

  if v_paid_total >= v_invoice.total_amount and v_invoice.total_amount > 0 then
    v_next_status := 'paid';
  elsif v_paid_total > 0 then
    v_next_status := 'partially_paid';
  else
    v_next_status := 'issued';
  end if;

  update public.invoices
  set
    status = v_next_status,
    amount_paid = v_paid_total
  where id = v_invoice.id
    and business_id = p_business_id
  returning * into v_invoice;

  return v_invoice;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Void Active Unpaid Invoice Atomically
-- Allowed roles: owner, admin
-- ---------------------------------------------------------------------------

create or replace function public.void_invoice(
  p_business_id uuid,
  p_invoice_id uuid,
  p_reason text default null
)
returns public.invoices
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_invoice public.invoices;
  v_clean_reason text := nullif(trim(p_reason), '');
begin
  if p_business_id is null or p_invoice_id is null then
    raise exception 'Business ID and invoice ID are required';
  end if;

  if v_user_id is null or not public.has_business_role(p_business_id, array['owner', 'admin']) then
    raise exception 'Only business owners and admins can void invoices';
  end if;

  select inv.order_id
  into v_order_id
  from public.invoices inv
  where inv.id = p_invoice_id
    and inv.business_id = p_business_id;

  if not found then
    raise exception 'Invoice not found in this business';
  end if;

  perform 1
  from public.orders
  where id = v_order_id
    and business_id = p_business_id
  for update;

  select *
  into v_invoice
  from public.invoices
  where id = p_invoice_id
    and business_id = p_business_id
  for update;

  if v_invoice.status = 'void' then
    raise exception 'Invoice is already void';
  end if;

  if v_invoice.status = 'paid' or v_invoice.amount_paid > 0 then
    raise exception 'Cannot void an invoice with recorded completed payments';
  end if;

  perform 1
  from public.payments p
  where p.business_id = p_business_id
    and (p.invoice_id = v_invoice.id or p.order_id = v_order_id)
    and p.status in ('pending', 'completed')
  for update;

  if found then
    raise exception 'Cannot void an invoice while pending or completed payments exist';
  end if;

  update public.invoices
  set
    status = 'void',
    notes = case
      when v_clean_reason is null then v_invoice.notes
      when v_invoice.notes is null or trim(v_invoice.notes) = '' then 'Void reason: ' || v_clean_reason
      else v_invoice.notes || E'\nVoid reason: ' || v_clean_reason
    end
  where id = v_invoice.id
    and business_id = p_business_id
  returning * into v_invoice;

  return v_invoice;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Record Payment Transaction & Sync Order + Invoice Atomically
-- Allowed roles: owner, admin, staff
-- ---------------------------------------------------------------------------

drop function if exists public.record_payment_transaction(uuid, uuid, numeric, text, text, text, timestamptz, text);

create or replace function public.record_payment_transaction(
  p_business_id uuid,
  p_order_id uuid,
  p_amount numeric,
  p_method text,
  p_status text default 'completed',
  p_reference text default null,
  p_paid_at timestamptz default null,
  p_notes text default null,
  p_invoice_id uuid default null,
  p_idempotency_key text default null
)
returns public.payments
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_amount numeric(12, 2);
  v_clean_method text := nullif(trim(p_method), '');
  v_clean_status text := nullif(trim(p_status), '');
  v_clean_ref text := nullif(trim(p_reference), '');
  v_clean_notes text := nullif(trim(p_notes), '');
  v_clean_key text := nullif(trim(p_idempotency_key), '');
  v_request_hash text;
  v_existing public.payments;
  v_order public.orders;
  v_invoice public.invoices;
  v_completed_total numeric(12, 2);
  v_pending_total numeric(12, 2);
  v_payable_total numeric(12, 2);
  v_remaining numeric(12, 2);
  v_payment public.payments;
begin
  if p_business_id is null or p_order_id is null or p_amount is null or p_method is null or p_status is null then
    raise exception 'Business ID, order ID, amount, method, and status are required';
  end if;

  if v_user_id is null or not public.has_business_role(p_business_id, array['owner', 'admin', 'staff']) then
    raise exception 'Access denied for this business';
  end if;

  v_clean_amount := round(p_amount, 2);
  if v_clean_amount <= 0 then
    raise exception 'Payment amount must be greater than zero';
  end if;

  if v_clean_method is null
    or p_method <> v_clean_method
    or v_clean_method not in ('cash', 'bank_transfer', 'card', 'mobile_wallet', 'payment_link', 'other') then
    raise exception 'Invalid payment method: %', coalesce(p_method, 'NULL');
  end if;

  if v_clean_status is null
    or p_status <> v_clean_status
    or v_clean_status not in ('pending', 'completed', 'failed') then
    raise exception 'Invalid initial payment status: %. Refunds must use update_payment_status.', coalesce(p_status, 'NULL');
  end if;

  if v_clean_key is not null then
    v_request_hash := md5(
      p_order_id::text
      || '|' || coalesce(p_invoice_id::text, '')
      || '|' || v_clean_amount::text
      || '|' || v_clean_method
      || '|' || v_clean_status
      || '|' || coalesce(v_clean_ref, '')
      || '|' || coalesce(p_paid_at::text, 'AUTO')
      || '|' || coalesce(v_clean_notes, '')
    );
  end if;

  -- Lock root order row first
  select *
  into v_order
  from public.orders
  where id = p_order_id
    and business_id = p_business_id
  for update;

  if not found then
    raise exception 'Order not found in this business';
  end if;

  -- Idempotency check (after order lock for same-order concurrency)
  if v_clean_key is not null then
    select *
    into v_existing
    from public.payments
    where business_id = p_business_id
      and idempotency_key = v_clean_key;

    if found then
      if v_existing.idempotency_hash is distinct from v_request_hash then
        raise exception 'Idempotency key has already been used with a different payment payload';
      end if;
      return v_existing;
    end if;
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'Cannot record payments for a cancelled order';
  end if;

  if p_invoice_id is not null then
    select *
    into v_invoice
    from public.invoices
    where id = p_invoice_id
      and business_id = p_business_id
    for update;

    if not found then
      raise exception 'Invoice not found in this business';
    end if;

    if v_invoice.order_id <> v_order.id then
      raise exception 'Invoice does not belong to the specified order';
    end if;

    if v_invoice.status = 'void' then
      raise exception 'Cannot record payments against a void invoice';
    end if;

    if v_invoice.status = 'draft' then
      raise exception 'Issue the draft invoice before recording payments';
    end if;
  else
    select *
    into v_invoice
    from public.invoices
    where order_id = v_order.id
      and business_id = p_business_id
      and status <> 'void'
    for update;

    if found and v_invoice.status = 'draft' then
      raise exception 'Order has an unissued draft invoice; issue or void it before recording payments';
    end if;
  end if;

  -- Lock existing payments on this order before validating remaining balance
  perform 1
  from public.payments
  where order_id = v_order.id
    and business_id = p_business_id
  for update;

  if v_clean_status in ('pending', 'completed') then
    select
      coalesce(sum(amount) filter (where status = 'completed'), 0)::numeric(12, 2),
      coalesce(sum(amount) filter (where status = 'pending'), 0)::numeric(12, 2)
    into v_completed_total, v_pending_total
    from public.payments
    where order_id = v_order.id
      and business_id = p_business_id;

    v_payable_total := coalesce(v_invoice.total_amount, v_order.total_amount);

    if (v_completed_total + v_pending_total + v_clean_amount) > v_payable_total then
      v_remaining := greatest(0, v_payable_total - v_completed_total - v_pending_total);
      raise exception 'Payment amount (%) exceeds remaining payable balance (%)', v_clean_amount, v_remaining;
    end if;
  end if;

  begin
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
      recorded_by,
      idempotency_key,
      idempotency_hash
    )
    values (
      p_business_id,
      v_order.id,
      v_invoice.id,
      v_clean_amount,
      v_clean_method,
      v_clean_status,
      v_clean_ref,
      coalesce(p_paid_at, timezone('utc', now())),
      v_clean_notes,
      v_user_id,
      v_clean_key,
      v_request_hash
    )
    returning * into v_payment;
  exception
    when unique_violation then
      if v_clean_key is null then
        raise;
      end if;

      select *
      into v_existing
      from public.payments
      where business_id = p_business_id
        and idempotency_key = v_clean_key;

      if not found or v_existing.idempotency_hash is distinct from v_request_hash then
        raise exception 'Idempotency key has already been used with a different payment payload';
      end if;

      return v_existing;
  end;

  perform public._sync_order_and_invoice_payment_totals(p_business_id, v_order.id);

  return v_payment;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Payment Lifecycle Transitions (Settle Pending / Mark Failed / Full Refund)
-- pending -> completed | failed : owner, admin, staff
-- completed -> refunded (full refund) : owner, admin
-- ---------------------------------------------------------------------------

create or replace function public.update_payment_status(
  p_business_id uuid,
  p_payment_id uuid,
  p_next_status text,
  p_notes text default null
)
returns public.payments
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_next_status text := nullif(trim(p_next_status), '');
  v_clean_notes text := nullif(trim(p_notes), '');
  v_order_id uuid;
  v_order public.orders;
  v_invoice public.invoices;
  v_payment public.payments;
  v_other_completed numeric(12, 2);
  v_other_pending numeric(12, 2);
  v_payable_total numeric(12, 2);
  v_remaining numeric(12, 2);
begin
  if p_business_id is null or p_payment_id is null or p_next_status is null then
    raise exception 'Business ID, payment ID, and target status are required';
  end if;

  if v_user_id is null or not public.has_business_role(p_business_id, array['owner', 'admin', 'staff']) then
    raise exception 'Access denied for this business';
  end if;

  if v_next_status is null
    or p_next_status <> v_next_status
    or v_next_status not in ('completed', 'failed', 'refunded') then
    raise exception 'Invalid target payment status: %', coalesce(p_next_status, 'NULL');
  end if;

  select p.order_id
  into v_order_id
  from public.payments p
  where p.id = p_payment_id
    and p.business_id = p_business_id;

  if not found then
    raise exception 'Payment not found in this business';
  end if;

  -- Consistent locking order: orders -> invoices -> payments
  select *
  into v_order
  from public.orders
  where id = v_order_id
    and business_id = p_business_id
  for update;

  select *
  into v_invoice
  from public.invoices
  where order_id = v_order_id
    and business_id = p_business_id
    and status <> 'void'
  for update;

  perform 1
  from public.payments
  where order_id = v_order_id
    and business_id = p_business_id
  for update;

  select *
  into v_payment
  from public.payments
  where id = p_payment_id
    and business_id = p_business_id;

  if v_payment.status = v_next_status then
    raise exception 'Payment is already in % status', v_next_status;
  end if;

  if v_payment.status = 'pending' and v_next_status in ('completed', 'failed') then
    if not public.has_business_role(p_business_id, array['owner', 'admin', 'staff']) then
      raise exception 'Access denied for settling pending payments';
    end if;
  elsif v_payment.status = 'completed' and v_next_status = 'refunded' then
    if not public.has_business_role(p_business_id, array['owner', 'admin']) then
      raise exception 'Only business owners and admins can refund completed payments';
    end if;
  else
    raise exception 'Cannot transition payment from % to %', v_payment.status, v_next_status;
  end if;

  if v_next_status = 'completed' then
    if v_order.status = 'cancelled' then
      raise exception 'Cannot complete a payment for a cancelled order';
    end if;

    if v_payment.invoice_id is not null then
      if v_invoice.id is null or v_invoice.id <> v_payment.invoice_id then
        raise exception 'Cannot complete payment against a void or missing invoice';
      end if;
      if v_invoice.status = 'draft' then
        raise exception 'Issue the draft invoice before completing this payment';
      end if;
    elsif v_invoice.id is not null and v_invoice.status = 'draft' then
      raise exception 'Order has an unissued draft invoice; issue or void it before completing this payment';
    end if;

    select
      coalesce(sum(amount) filter (where status = 'completed' and id <> v_payment.id), 0)::numeric(12, 2),
      coalesce(sum(amount) filter (where status = 'pending' and id <> v_payment.id), 0)::numeric(12, 2)
    into v_other_completed, v_other_pending
    from public.payments
    where order_id = v_order_id
      and business_id = p_business_id;

    v_payable_total := coalesce(v_invoice.total_amount, v_order.total_amount);

    if (v_other_completed + v_other_pending + v_payment.amount) > v_payable_total then
      v_remaining := greatest(0, v_payable_total - v_other_completed - v_other_pending);
      raise exception 'Completing payment (%) exceeds remaining payable balance (%)', v_payment.amount, v_remaining;
    end if;
  end if;

  update public.payments
  set
    status = v_next_status,
    notes = case
      when v_clean_notes is null then v_payment.notes
      when v_payment.notes is null or trim(v_payment.notes) = '' then v_next_status || ' note: ' || v_clean_notes
      else v_payment.notes || E'\n' || v_next_status || ' note: ' || v_clean_notes
    end
  where id = v_payment.id
    and business_id = p_business_id
  returning * into v_payment;

  perform public._sync_order_and_invoice_payment_totals(p_business_id, v_order_id);

  return v_payment;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Direct PostgREST / RLS Hardening on Invoices and Payments
-- Preserve SELECT via existing is_business_member policies; enforce RPC-only writes.
-- ---------------------------------------------------------------------------

drop policy if exists "invoices_insert_member" on public.invoices;
drop policy if exists "invoices_update_member" on public.invoices;
drop policy if exists "invoices_delete_owner_or_admin" on public.invoices;

drop policy if exists "payments_insert_member" on public.payments;
drop policy if exists "payments_update_owner_or_admin" on public.payments;
drop policy if exists "payments_delete_owner_or_admin" on public.payments;

revoke insert, update, delete on table public.invoices from public, anon, authenticated;
revoke insert, update, delete on table public.payments from public, anon, authenticated;

revoke select on table public.invoices from public, anon;
revoke select on table public.payments from public, anon;

grant select on table public.invoices to authenticated;
grant select on table public.payments to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Verify Signatures Against pg_proc and Enforce Function Grants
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
        ('create_invoice_for_order', 'uuid, uuid, date, date, text, boolean'),
        ('issue_invoice', 'uuid, uuid'),
        ('void_invoice', 'uuid, uuid, text'),
        ('record_payment_transaction', 'uuid, uuid, numeric, text, text, text, timestamp with time zone, text, uuid, text'),
        ('update_payment_status', 'uuid, uuid, text, text')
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

  -- Internal helper must never be executable by public, anon, or authenticated
  select count(*)
  into v_match_count
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = '_sync_order_and_invoice_payment_totals'
    and pg_catalog.oidvectortypes(p.proargtypes) = 'uuid, uuid';

  if v_match_count <> 1 then
    raise exception 'Expected helper function public._sync_order_and_invoice_payment_totals(uuid, uuid) in pg_proc';
  end if;

  revoke all on function public._sync_order_and_invoice_payment_totals(uuid, uuid) from public, anon, authenticated;
end;
$$;
