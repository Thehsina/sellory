-- Auto-confirm pending orders when full payment is completed.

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
  set
    payment_status = v_next_payment_status,
    status = case
      when v_next_payment_status = 'paid' and status = 'pending' then 'confirmed'
      else status
    end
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

revoke all on function public._sync_order_and_invoice_payment_totals(uuid, uuid) from public, anon, authenticated;
