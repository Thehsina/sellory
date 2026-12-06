-- Sellory Demo Mode: Tenant Flag, Demo Isolation Guard, Idempotent Seed & Atomic Reset
-- 1. Adds businesses.is_demo flag (default false for all real tenants).
-- 2. Prevents demo account members from creating additional businesses via create_business_with_owner.
-- 3. Adds service-role-only reset_demo_workspace(uuid) function that atomically restores
--    all baseline demo records for the dedicated demo business without affecting any other tenant.

alter table public.businesses
  add column if not exists is_demo boolean not null default false;

-- Enforce at DB RPC level that members of a demo tenant cannot spin up extra businesses.
create or replace function public.create_business_with_owner(
  p_name text,
  p_slug text,
  p_business_type text default null,
  p_description text default null,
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

  if exists (
    select 1
    from public.business_members bm
    join public.businesses b on b.id = bm.business_id
    where bm.user_id = v_user_id
      and b.is_demo = true
  ) then
    raise exception 'Demo accounts cannot create additional businesses';
  end if;

  -- Ensure profile row exists even if user predates trigger setup
  insert into public.profiles (id, email, full_name)
  select
    u.id,
    coalesce(u.email, ''),
    coalesce(u.raw_user_meta_data ->> 'full_name', '')
  from auth.users u
  where u.id = v_user_id
  on conflict (id) do nothing;

  insert into public.businesses (
    name,
    slug,
    business_type,
    description,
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
    nullif(trim(p_business_type), ''),
    nullif(trim(p_description), ''),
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

revoke all on function public.create_business_with_owner(text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.create_business_with_owner(text, text, text, text, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Atomic Demo Workspace Seed & Reset (service_role only)
-- ---------------------------------------------------------------------------

create or replace function public.reset_demo_workspace(
  p_demo_user_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_demo_business_id constant uuid := '00000000-0000-4000-8000-00000000d001';
  v_demo_user_id uuid := p_demo_user_id;
  v_now timestamptz := timezone('utc', now());
  v_today date := current_date;

  -- Categories
  v_cat_candles uuid := '00000000-0000-4000-8000-00000000c001';
  v_cat_diffusers uuid := '00000000-0000-4000-8000-00000000c002';
  v_cat_gifts uuid := '00000000-0000-4000-8000-00000000c003';
  v_cat_sprays uuid := '00000000-0000-4000-8000-00000000c004';

  -- Products
  v_prod_1 uuid := '00000000-0000-4000-8000-00000000a001';
  v_prod_2 uuid := '00000000-0000-4000-8000-00000000a002';
  v_prod_3 uuid := '00000000-0000-4000-8000-00000000a003';
  v_prod_4 uuid := '00000000-0000-4000-8000-00000000a004';
  v_prod_5 uuid := '00000000-0000-4000-8000-00000000a005';
  v_prod_6 uuid := '00000000-0000-4000-8000-00000000a006';
  v_prod_7 uuid := '00000000-0000-4000-8000-00000000a007';
  v_prod_8 uuid := '00000000-0000-4000-8000-00000000a008';
  v_prod_9 uuid := '00000000-0000-4000-8000-00000000a009';

  -- Customers
  v_cust_1 uuid := '00000000-0000-4000-8000-00000000b001';
  v_cust_2 uuid := '00000000-0000-4000-8000-00000000b002';
  v_cust_3 uuid := '00000000-0000-4000-8000-00000000b003';
  v_cust_4 uuid := '00000000-0000-4000-8000-00000000b004';
  v_cust_5 uuid := '00000000-0000-4000-8000-00000000b005';
  v_cust_6 uuid := '00000000-0000-4000-8000-00000000b006';
  v_cust_7 uuid := '00000000-0000-4000-8000-00000000b007';

  -- Orders
  v_ord_1 uuid := '00000000-0000-4000-8000-00000000e001';
  v_ord_2 uuid := '00000000-0000-4000-8000-00000000e002';
  v_ord_3 uuid := '00000000-0000-4000-8000-00000000e003';
  v_ord_4 uuid := '00000000-0000-4000-8000-00000000e004';
  v_ord_5 uuid := '00000000-0000-4000-8000-00000000e005';
  v_ord_6 uuid := '00000000-0000-4000-8000-00000000e006';
  v_ord_7 uuid := '00000000-0000-4000-8000-00000000e007';
  v_ord_8 uuid := '00000000-0000-4000-8000-00000000e008';
  v_ord_9 uuid := '00000000-0000-4000-8000-00000000e009';
  v_ord_10 uuid := '00000000-0000-4000-8000-00000000e010';

  -- Invoices
  v_inv_1 uuid := '00000000-0000-4000-8000-00000000f001';
  v_inv_2 uuid := '00000000-0000-4000-8000-00000000f002';
  v_inv_3 uuid := '00000000-0000-4000-8000-00000000f003';
  v_inv_4 uuid := '00000000-0000-4000-8000-00000000f004';
  v_inv_5 uuid := '00000000-0000-4000-8000-00000000f005';
  v_inv_6 uuid := '00000000-0000-4000-8000-00000000f006';
  v_inv_7 uuid := '00000000-0000-4000-8000-00000000f007';
  v_inv_8 uuid := '00000000-0000-4000-8000-00000000f008';
  v_inv_9 uuid := '00000000-0000-4000-8000-00000000f009';
begin
  if v_demo_user_id is null then
    select bm.user_id
    into v_demo_user_id
    from public.business_members bm
    where bm.business_id = v_demo_business_id
    order by bm.created_at asc
    limit 1;
  end if;

  if v_demo_user_id is null then
    raise exception 'Demo user ID is required to initialize the demo workspace';
  end if;

  -- Ensure profile exists for the demo auth user
  insert into public.profiles (id, email, full_name)
  select
    u.id,
    coalesce(u.email, ''),
    coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), 'Sellory Demo')
  from auth.users u
  where u.id = v_demo_user_id
  on conflict (id) do update
    set full_name = excluded.full_name;

  -- Restore or create the dedicated demo business
  insert into public.businesses (
    id,
    name,
    slug,
    business_type,
    description,
    currency,
    timezone,
    phone,
    email,
    address,
    order_prefix,
    next_order_number,
    invoice_prefix,
    next_invoice_number,
    created_by,
    is_demo
  )
  values (
    v_demo_business_id,
    'Bloom & Co. Atelier',
    'bloom-atelier-demo',
    'Home & Decor',
    'Small-batch botanical soy candles, ceramic diffusers, and curated gift sets sold via Instagram, WhatsApp, and studio pop-ups.',
    'AED',
    'Asia/Dubai',
    '+971 4 555 0108',
    'studio@bloomatelier-demo.com',
    'Alserkal Avenue, Warehouse 42, Al Quoz, Dubai, UAE',
    'ORD',
    11,
    'INV',
    10,
    v_demo_user_id,
    true
  )
  on conflict (id) do update
    set
      name = excluded.name,
      slug = excluded.slug,
      business_type = excluded.business_type,
      description = excluded.description,
      currency = excluded.currency,
      timezone = excluded.timezone,
      phone = excluded.phone,
      email = excluded.email,
      address = excluded.address,
      order_prefix = excluded.order_prefix,
      next_order_number = excluded.next_order_number,
      invoice_prefix = excluded.invoice_prefix,
      next_invoice_number = excluded.next_invoice_number,
      is_demo = true;

  -- Ensure demo user only holds least-privilege 'staff' membership on the demo tenant
  delete from public.business_members
  where user_id = v_demo_user_id
    and business_id <> v_demo_business_id;

  insert into public.business_members (business_id, user_id, role, status)
  values (v_demo_business_id, v_demo_user_id, 'staff', 'active')
  on conflict (business_id, user_id) do update
    set role = 'staff', status = 'active';

  -- Wipe existing demo-tenant operational rows in strict FK & trigger-safe order
  delete from public.payments where business_id = v_demo_business_id;
  delete from public.invoices where business_id = v_demo_business_id;
  delete from public.order_items where business_id = v_demo_business_id;
  delete from public.inventory_movements where business_id = v_demo_business_id;
  delete from public.orders where business_id = v_demo_business_id;

  -- Satisfy trg_products_prevent_unsafe_delete without disabling the trigger
  update public.products
  set stock_quantity = 0
  where business_id = v_demo_business_id;

  delete from public.products where business_id = v_demo_business_id;
  delete from public.product_categories where business_id = v_demo_business_id;
  delete from public.customers where business_id = v_demo_business_id;

  -- 1. Product Categories
  insert into public.product_categories (id, business_id, name, description, created_at)
  values
    (v_cat_candles, v_demo_business_id, 'Soy Candles', 'Hand-poured botanical soy wax candles in reusable vessels', v_now - interval '25 days'),
    (v_cat_diffusers, v_demo_business_id, 'Ceramic Diffusers', 'Matte stoneware ultrasonic and reed diffusers', v_now - interval '25 days'),
    (v_cat_gifts, v_demo_business_id, 'Gift Sets', 'Curated seasonal boxes ready for gifting', v_now - interval '25 days'),
    (v_cat_sprays, v_demo_business_id, 'Botanical Sprays', 'Linen, room, and pillow mists', v_now - interval '25 days');

  -- 2. Products (8 active + 1 inactive, 2 low-stock)
  insert into public.products (
    id, business_id, category_id, name, sku, description, price, cost_price,
    stock_quantity, low_stock_threshold, is_active, created_at
  )
  values
    (v_prod_1, v_demo_business_id, v_cat_candles, 'Amber Fig Soy Candle (8 oz)', 'SC-AMB-08', 'Warm Mediterranean fig, cedarwood, and amber resin hand-poured in smoked glass.', 125.00, 42.00, 36, 8, true, v_now - interval '24 days'),
    (v_prod_2, v_demo_business_id, v_cat_candles, 'Cedar & Bergamot Candle', 'SC-CED-12', 'Crisp Calabrian bergamot balanced with Atlas cedar and vetiver.', 155.00, 52.00, 16, 6, true, v_now - interval '24 days'),
    (v_prod_3, v_demo_business_id, v_cat_diffusers, 'Fluted Stoneware Reed Diffuser', 'CD-FLS-01', 'Hand-thrown stoneware vessel with rattan reeds and hinoki cypress oil.', 215.00, 78.00, 4, 5, true, v_now - interval '24 days'),
    (v_prod_4, v_demo_business_id, v_cat_diffusers, 'Matte Clay Ultrasonic Diffuser', 'CD-MCU-02', 'Whisper-quiet ceramic mist diffuser with warm ambient glow and 4-hour timer.', 315.00, 125.00, 8, 5, true, v_now - interval '24 days'),
    (v_prod_5, v_demo_business_id, v_cat_gifts, 'Evening Calm Gift Box', 'GS-EVC-01', 'Includes Amber Fig candle, linen mist, and brass wick trimmer in linen keepsake box.', 350.00, 132.00, 3, 5, true, v_now - interval '24 days'),
    (v_prod_6, v_demo_business_id, v_cat_gifts, 'Hostess Trio Candle Set', 'GS-HTC-03', 'Three 4 oz travel tins featuring signature botanical blends.', 285.00, 105.00, 13, 5, true, v_now - interval '24 days'),
    (v_prod_7, v_demo_business_id, v_cat_sprays, 'Eucalyptus Linen Mist (150 ml)', 'BS-EUC-15', 'Steam-distilled eucalyptus and lavender hydrosol for bedding and upholstery.', 88.00, 28.00, 30, 10, true, v_now - interval '24 days'),
    (v_prod_8, v_demo_business_id, v_cat_sprays, 'Neroli & White Tea Room Spray', 'BS-NER-15', 'Bright Tunisian neroli blossom with soft white tea notes.', 95.00, 30.00, 22, 8, true, v_now - interval '24 days'),
    (v_prod_9, v_demo_business_id, v_cat_candles, 'Winter Pine Limited Candle', 'SC-WPL-08', 'Seasonal winter edition archived until next holiday release.', 135.00, 45.00, 0, 5, false, v_now - interval '24 days');

  -- 3. Customers
  insert into public.customers (
    id, business_id, name, email, phone, instagram_handle, whatsapp_number, address, notes, created_at
  )
  values
    (v_cust_1, v_demo_business_id, 'Maya Lin', 'maya.lin@example.com', '+971 50 555 0141', '@mayalin.home', '+971 50 555 0141', 'Downtown Dubai, Blvd Plaza Tower 1, Apt 1404', 'Prefers gift wrapping and weekend delivery.', v_now - interval '23 days'),
    (v_cust_2, v_demo_business_id, 'Daniel Brooks', 'daniel.brooks@example.com', '+971 52 555 0192', '@dbrooks_studio', '+971 52 555 0192', 'Jumeirah 1, Villa 18, Al Wasl Road, Dubai', 'Interior stylist — orders studio staging pieces.', v_now - interval '20 days'),
    (v_cust_3, v_demo_business_id, 'Nadia Al-Mansoor', 'nadia.m@example.com', '+971 55 555 0138', '@nadia.interiors', '+971 55 555 0138', 'DIFC Gate Village 4, Office 208, Dubai', 'Corporate gifting contact.', v_now - interval '17 days'),
    (v_cust_4, v_demo_business_id, 'Chloe Bennett', 'chloe.bennett@example.com', '+971 56 555 0174', '@chloeb_design', null, 'Dubai Marina, Marina Gate 2, Apt 2105', 'Repeat boutique pop-up buyer.', v_now - interval '14 days'),
    (v_cust_5, v_demo_business_id, 'Omar Farooq', 'omar.farooq@example.com', '+971 58 555 0119', '@omarfarooq', '+971 58 555 0119', 'Business Bay, Executive Towers B, Apt 903, Dubai', 'Orders via WhatsApp catalog.', v_now - interval '11 days'),
    (v_cust_6, v_demo_business_id, 'Sofia Rossi', 'sofia.rossi@example.com', '+971 50 555 0165', '@sofiarossi', '+971 50 555 0165', 'Palm Jumeirah, Shoreline Bldg 7, Dubai', 'Paid partial deposit on event gift boxes.', v_now - interval '7 days'),
    (v_cust_7, v_demo_business_id, 'Liam Carter', 'liam.carter@example.com', '+971 54 555 0188', null, '+971 54 555 0188', 'Al Barsha 1, Villa 9, Dubai', 'Cancelled prior order before shipment.', v_now - interval '5 days');

  -- 4. Orders (10 orders spanning statuses, channels, and last 21 days)
  insert into public.orders (
    id, business_id, customer_id, order_number, channel, status, payment_status,
    subtotal, discount_amount, tax_amount, shipping_fee, total_amount, notes, ordered_at, created_by
  )
  values
    (v_ord_1, v_demo_business_id, v_cust_1, 'ORD-0001', 'instagram', 'delivered', 'paid', 729.00, 0.00, 0.00, 45.00, 774.00, 'Include handwritten thank-you card.', v_now - interval '21 days', v_demo_user_id),
    (v_ord_2, v_demo_business_id, v_cust_2, 'ORD-0002', 'whatsapp', 'delivered', 'paid', 625.00, 35.00, 0.00, 0.00, 590.00, 'Studio pickup discount applied.', v_now - interval '18 days', v_demo_user_id),
    (v_ord_3, v_demo_business_id, v_cust_3, 'ORD-0003', 'website', 'shipped', 'partially_paid', 1130.00, 0.00, 56.50, 0.00, 1186.50, '50% deposit cleared; balance transfer pending verification.', v_now - interval '15 days', v_demo_user_id),
    (v_ord_4, v_demo_business_id, v_cust_4, 'ORD-0004', 'in_person', 'delivered', 'paid', 836.00, 0.00, 0.00, 0.00, 836.00, 'Alserkal weekend pop-up booth purchase.', v_now - interval '12 days', v_demo_user_id),
    (v_ord_5, v_demo_business_id, v_cust_5, 'ORD-0005', 'whatsapp', 'processing', 'unpaid', 815.00, 0.00, 0.00, 55.00, 870.00, 'Card payment declined once; customer retrying via link.', v_now - interval '9 days', v_demo_user_id),
    (v_ord_6, v_demo_business_id, v_cust_1, 'ORD-0006', 'instagram', 'shipped', 'paid', 1130.00, 75.00, 0.00, 0.00, 1055.00, 'VIP repeat customer bundle.', v_now - interval '7 days', v_demo_user_id),
    (v_ord_7, v_demo_business_id, v_cust_6, 'ORD-0007', 'website', 'confirmed', 'partially_paid', 1300.00, 0.00, 0.00, 35.00, 1335.00, 'Remaining balance due prior to courier dispatch.', v_now - interval '5 days', v_demo_user_id),
    (v_ord_8, v_demo_business_id, v_cust_7, 'ORD-0008', 'other', 'cancelled', 'refunded', 465.00, 0.00, 0.00, 0.00, 465.00, 'Cancelled by customer prior to dispatch; stock restored.', v_now - interval '4 days', v_demo_user_id),
    (v_ord_9, v_demo_business_id, v_cust_3, 'ORD-0009', 'instagram', 'pending', 'unpaid', 880.00, 0.00, 0.00, 0.00, 880.00, 'Awaiting invoice creation and payment.', v_now - interval '2 days', v_demo_user_id),
    (v_ord_10, v_demo_business_id, v_cust_4, 'ORD-0010', 'whatsapp', 'pending', 'unpaid', 1145.00, 0.00, 0.00, 55.00, 1200.00, 'Draft invoice prepared for wholesale review.', v_now - interval '1 day', v_demo_user_id);

  -- 5. Order Items
  insert into public.order_items (
    business_id, order_id, product_id, product_name, sku, quantity, unit_price, line_total
  )
  values
    -- ORD-0001
    (v_demo_business_id, v_ord_1, v_prod_1, 'Amber Fig Soy Candle (8 oz)', 'SC-AMB-08', 2, 125.00, 250.00),
    (v_demo_business_id, v_ord_1, v_prod_3, 'Fluted Stoneware Reed Diffuser', 'CD-FLS-01', 1, 215.00, 215.00),
    (v_demo_business_id, v_ord_1, v_prod_7, 'Eucalyptus Linen Mist (150 ml)', 'BS-EUC-15', 3, 88.00, 264.00),
    -- ORD-0002
    (v_demo_business_id, v_ord_2, v_prod_2, 'Cedar & Bergamot Candle', 'SC-CED-12', 2, 155.00, 310.00),
    (v_demo_business_id, v_ord_2, v_prod_4, 'Matte Clay Ultrasonic Diffuser', 'CD-MCU-02', 1, 315.00, 315.00),
    -- ORD-0003
    (v_demo_business_id, v_ord_3, v_prod_3, 'Fluted Stoneware Reed Diffuser', 'CD-FLS-01', 2, 215.00, 430.00),
    (v_demo_business_id, v_ord_3, v_prod_5, 'Evening Calm Gift Box', 'GS-EVC-01', 2, 350.00, 700.00),
    -- ORD-0004
    (v_demo_business_id, v_ord_4, v_prod_1, 'Amber Fig Soy Candle (8 oz)', 'SC-AMB-08', 3, 125.00, 375.00),
    (v_demo_business_id, v_ord_4, v_prod_6, 'Hostess Trio Candle Set', 'GS-HTC-03', 1, 285.00, 285.00),
    (v_demo_business_id, v_ord_4, v_prod_7, 'Eucalyptus Linen Mist (150 ml)', 'BS-EUC-15', 2, 88.00, 176.00),
    -- ORD-0005
    (v_demo_business_id, v_ord_5, v_prod_2, 'Cedar & Bergamot Candle', 'SC-CED-12', 2, 155.00, 310.00),
    (v_demo_business_id, v_ord_5, v_prod_4, 'Matte Clay Ultrasonic Diffuser', 'CD-MCU-02', 1, 315.00, 315.00),
    (v_demo_business_id, v_ord_5, v_prod_8, 'Neroli & White Tea Room Spray', 'BS-NER-15', 2, 95.00, 190.00),
    -- ORD-0006
    (v_demo_business_id, v_ord_6, v_prod_3, 'Fluted Stoneware Reed Diffuser', 'CD-FLS-01', 2, 215.00, 430.00),
    (v_demo_business_id, v_ord_6, v_prod_5, 'Evening Calm Gift Box', 'GS-EVC-01', 2, 350.00, 700.00),
    -- ORD-0007
    (v_demo_business_id, v_ord_7, v_prod_1, 'Amber Fig Soy Candle (8 oz)', 'SC-AMB-08', 2, 125.00, 250.00),
    (v_demo_business_id, v_ord_7, v_prod_5, 'Evening Calm Gift Box', 'GS-EVC-01', 3, 350.00, 1050.00),
    -- ORD-0008 (cancelled)
    (v_demo_business_id, v_ord_8, v_prod_2, 'Cedar & Bergamot Candle', 'SC-CED-12', 3, 155.00, 465.00),
    -- ORD-0009
    (v_demo_business_id, v_ord_9, v_prod_1, 'Amber Fig Soy Candle (8 oz)', 'SC-AMB-08', 2, 125.00, 250.00),
    (v_demo_business_id, v_ord_9, v_prod_4, 'Matte Clay Ultrasonic Diffuser', 'CD-MCU-02', 2, 315.00, 630.00),
    -- ORD-0010
    (v_demo_business_id, v_ord_10, v_prod_3, 'Fluted Stoneware Reed Diffuser', 'CD-FLS-01', 4, 215.00, 860.00),
    (v_demo_business_id, v_ord_10, v_prod_6, 'Hostess Trio Candle Set', 'GS-HTC-03', 1, 285.00, 285.00);

  -- 6. Inventory Movements (chronological ledger matching each product's exact final stock_quantity)
  insert into public.inventory_movements (
    business_id, product_id, movement_type, quantity_change, stock_after, reference_type, reference_id, notes, created_by, created_at
  )
  values
    -- Initial opening stock (-24d)
    (v_demo_business_id, v_prod_1, 'initial', 30, 30, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_2, 'initial', 20, 20, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_3, 'initial', 14, 14, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_4, 'initial', 12, 12, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_5, 'initial', 10, 10, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_6, 'initial', 15, 15, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_7, 'initial', 35, 35, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_8, 'initial', 24, 24, 'manual', null, 'Opening inventory count', v_demo_user_id, v_now - interval '24 days'),
    (v_demo_business_id, v_prod_9, 'initial', 4, 4, 'manual', null, 'Winter holiday leftover stock', v_demo_user_id, v_now - interval '24 days'),

    -- ORD-0001 (-21d)
    (v_demo_business_id, v_prod_1, 'sale', -2, 28, 'order', v_ord_1, 'Order ORD-0001', v_demo_user_id, v_now - interval '21 days'),
    (v_demo_business_id, v_prod_3, 'sale', -1, 13, 'order', v_ord_1, 'Order ORD-0001', v_demo_user_id, v_now - interval '21 days'),
    (v_demo_business_id, v_prod_7, 'sale', -3, 32, 'order', v_ord_1, 'Order ORD-0001', v_demo_user_id, v_now - interval '21 days'),

    -- ORD-0002 (-18d)
    (v_demo_business_id, v_prod_2, 'sale', -2, 18, 'order', v_ord_2, 'Order ORD-0002', v_demo_user_id, v_now - interval '18 days'),
    (v_demo_business_id, v_prod_4, 'sale', -1, 11, 'order', v_ord_2, 'Order ORD-0002', v_demo_user_id, v_now - interval '18 days'),

    -- ORD-0003 (-15d)
    (v_demo_business_id, v_prod_3, 'sale', -2, 11, 'order', v_ord_3, 'Order ORD-0003', v_demo_user_id, v_now - interval '15 days'),
    (v_demo_business_id, v_prod_5, 'sale', -2, 8, 'order', v_ord_3, 'Order ORD-0003', v_demo_user_id, v_now - interval '15 days'),

    -- Seasonal archive adjustment (-14d)
    (v_demo_business_id, v_prod_9, 'adjustment', -4, 0, 'manual', null, 'Archived seasonal candle stock', v_demo_user_id, v_now - interval '14 days'),

    -- ORD-0004 (-12d)
    (v_demo_business_id, v_prod_1, 'sale', -3, 25, 'order', v_ord_4, 'Order ORD-0004', v_demo_user_id, v_now - interval '12 days'),
    (v_demo_business_id, v_prod_6, 'sale', -1, 14, 'order', v_ord_4, 'Order ORD-0004', v_demo_user_id, v_now - interval '12 days'),
    (v_demo_business_id, v_prod_7, 'sale', -2, 30, 'order', v_ord_4, 'Order ORD-0004', v_demo_user_id, v_now - interval '12 days'),

    -- Batch restock (-10d)
    (v_demo_business_id, v_prod_1, 'restock', 15, 40, 'manual', null, 'Fresh studio pour batch #14', v_demo_user_id, v_now - interval '10 days'),

    -- ORD-0005 (-9d)
    (v_demo_business_id, v_prod_2, 'sale', -2, 16, 'order', v_ord_5, 'Order ORD-0005', v_demo_user_id, v_now - interval '9 days'),
    (v_demo_business_id, v_prod_4, 'sale', -1, 10, 'order', v_ord_5, 'Order ORD-0005', v_demo_user_id, v_now - interval '9 days'),
    (v_demo_business_id, v_prod_8, 'sale', -2, 22, 'order', v_ord_5, 'Order ORD-0005', v_demo_user_id, v_now - interval '9 days'),

    -- ORD-0006 (-7d)
    (v_demo_business_id, v_prod_3, 'sale', -2, 9, 'order', v_ord_6, 'Order ORD-0006', v_demo_user_id, v_now - interval '7 days'),
    (v_demo_business_id, v_prod_5, 'sale', -2, 6, 'order', v_ord_6, 'Order ORD-0006', v_demo_user_id, v_now - interval '7 days'),

    -- Showroom sample adjustment (-6d)
    (v_demo_business_id, v_prod_3, 'adjustment', -1, 8, 'manual', null, 'Showroom display tester unit', v_demo_user_id, v_now - interval '6 days'),

    -- ORD-0007 (-5d)
    (v_demo_business_id, v_prod_1, 'sale', -2, 38, 'order', v_ord_7, 'Order ORD-0007', v_demo_user_id, v_now - interval '5 days'),
    (v_demo_business_id, v_prod_5, 'sale', -3, 3, 'order', v_ord_7, 'Order ORD-0007', v_demo_user_id, v_now - interval '5 days'),

    -- ORD-0008 sale (-4d) and cancellation restock (-3d)
    (v_demo_business_id, v_prod_2, 'sale', -3, 13, 'order', v_ord_8, 'Order ORD-0008', v_demo_user_id, v_now - interval '4 days'),
    (v_demo_business_id, v_prod_2, 'return', 3, 16, 'order', v_ord_8, 'Cancelled ORD-0008: Customer changed event date', v_demo_user_id, v_now - interval '3 days'),

    -- ORD-0009 (-2d)
    (v_demo_business_id, v_prod_1, 'sale', -2, 36, 'order', v_ord_9, 'Order ORD-0009', v_demo_user_id, v_now - interval '2 days'),
    (v_demo_business_id, v_prod_4, 'sale', -2, 8, 'order', v_ord_9, 'Order ORD-0009', v_demo_user_id, v_now - interval '2 days'),

    -- ORD-0010 (-1d)
    (v_demo_business_id, v_prod_3, 'sale', -4, 4, 'order', v_ord_10, 'Order ORD-0010', v_demo_user_id, v_now - interval '1 day'),
    (v_demo_business_id, v_prod_6, 'sale', -1, 13, 'order', v_ord_10, 'Order ORD-0010', v_demo_user_id, v_now - interval '1 day');

  -- 7. Invoices (covering paid, partially_paid, issued+overdue, void, and draft; ORD-0009 left uninvoiced)
  insert into public.invoices (
    id, business_id, order_id, customer_id, invoice_number, status,
    issue_date, due_date, subtotal, discount_amount, tax_amount, shipping_fee,
    total_amount, amount_paid, notes
  )
  values
    (v_inv_1, v_demo_business_id, v_ord_1, v_cust_1, 'INV-0001', 'paid', v_today - 21, v_today - 14, 729.00, 0.00, 0.00, 45.00, 774.00, 774.00, 'Paid in full at checkout.'),
    (v_inv_2, v_demo_business_id, v_ord_2, v_cust_2, 'INV-0002', 'paid', v_today - 18, v_today - 11, 625.00, 35.00, 0.00, 0.00, 590.00, 590.00, 'Settled via bank transfer.'),
    (v_inv_3, v_demo_business_id, v_ord_3, v_cust_3, 'INV-0003', 'partially_paid', v_today - 15, v_today - 5, 1130.00, 0.00, 56.50, 0.00, 1186.50, 593.25, 'Balance transfer pending confirmation.'),
    (v_inv_4, v_demo_business_id, v_ord_4, v_cust_4, 'INV-0004', 'paid', v_today - 12, v_today - 12, 836.00, 0.00, 0.00, 0.00, 836.00, 836.00, 'Pop-up counter receipt.'),
    (v_inv_5, v_demo_business_id, v_ord_5, v_cust_5, 'INV-0005', 'issued', v_today - 9, v_today - 2, 815.00, 0.00, 0.00, 55.00, 870.00, 0.00, 'Reminder sent for overdue balance.'),
    (v_inv_6, v_demo_business_id, v_ord_6, v_cust_1, 'INV-0006', 'paid', v_today - 7, v_today + 7, 1130.00, 75.00, 0.00, 0.00, 1055.00, 1055.00, 'Paid via Apple Pay.'),
    (v_inv_7, v_demo_business_id, v_ord_7, v_cust_6, 'INV-0007', 'partially_paid', v_today - 5, v_today + 10, 1300.00, 0.00, 0.00, 35.00, 1335.00, 735.00, '55% deposit received.'),
    (v_inv_8, v_demo_business_id, v_ord_8, v_cust_7, 'INV-0008', 'void', v_today - 4, v_today + 3, 465.00, 0.00, 0.00, 0.00, 465.00, 0.00, 'Void reason: Order cancelled and refunded.'),
    (v_inv_9, v_demo_business_id, v_ord_10, v_cust_4, 'INV-0009', 'draft', v_today - 1, v_today + 14, 1145.00, 0.00, 0.00, 55.00, 1200.00, 0.00, 'Draft invoice ready to issue.');

  -- 8. Payments (completed, pending, failed, refunded across multiple methods)
  insert into public.payments (
    business_id, order_id, invoice_id, amount, method, status, reference, paid_at, notes, recorded_by
  )
  values
    (v_demo_business_id, v_ord_1, v_inv_1, 774.00, 'card', 'completed', 'CH-88412', v_now - interval '21 days', 'Visa ending 4242', v_demo_user_id),
    (v_demo_business_id, v_ord_2, v_inv_2, 590.00, 'bank_transfer', 'completed', 'UAE-2091', v_now - interval '18 days', 'Emirates NBD business transfer', v_demo_user_id),
    (v_demo_business_id, v_ord_3, v_inv_3, 593.25, 'payment_link', 'completed', 'LNK-5510', v_now - interval '15 days', 'Initial 50% deposit', v_demo_user_id),
    (v_demo_business_id, v_ord_3, v_inv_3, 593.25, 'bank_transfer', 'pending', 'UAE-2148', v_now - interval '2 days', 'Final 50% transfer awaiting settlement', v_demo_user_id),
    (v_demo_business_id, v_ord_4, v_inv_4, 836.00, 'cash', 'completed', 'POP-041', v_now - interval '12 days', 'Alserkal pop-up cash register', v_demo_user_id),
    (v_demo_business_id, v_ord_5, v_inv_5, 870.00, 'card', 'failed', 'ERR-902', v_now - interval '8 days', 'Card authorization declined (insufficient funds)', v_demo_user_id),
    (v_demo_business_id, v_ord_6, v_inv_6, 1055.00, 'mobile_wallet', 'completed', 'AP-77319', v_now - interval '7 days', 'Apple Pay express checkout', v_demo_user_id),
    (v_demo_business_id, v_ord_7, v_inv_7, 735.00, 'card', 'completed', 'CH-91044', v_now - interval '5 days', 'Event booking deposit', v_demo_user_id),
    (v_demo_business_id, v_ord_8, v_inv_8, 465.00, 'card', 'refunded', 'RF-33108', v_now - interval '3 days', 'refunded note: Full refund issued upon cancellation', v_demo_user_id);

  return v_demo_business_id;
end;
$$;

revoke all on function public.reset_demo_workspace(uuid) from public, anon, authenticated;
grant execute on function public.reset_demo_workspace(uuid) to service_role;
