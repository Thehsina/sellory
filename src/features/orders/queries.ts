import "server-only";

import { z } from "zod";
import { getEffectiveInvoiceStatus } from "@/features/invoices/schemas";
import { ORDER_STATUSES, ORDERS_PAGE_SIZE } from "@/features/orders/schemas";
import { createClient } from "@/lib/supabase/server";
import type {
  InventoryMovementType,
  InvoiceStatus,
  OrderChannel,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database";

export type OrderStatusFilter = "all" | OrderStatus;

export interface OrderListFilters {
  query: string;
  status: OrderStatusFilter;
  dateFrom: string;
  dateTo: string;
  page: number;
}

export interface OrderListItem {
  id: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string | null;
  channel: OrderChannel;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  totalAmount: number;
  orderedAt: string;
}

export interface OrderFormProductOption {
  id: string;
  name: string;
  sku: string | null;
  price: number;
  stockQuantity: number;
}

export interface OrderFormCustomerOption {
  id: string;
  name: string;
  phone: string | null;
  instagramHandle: string | null;
}

export interface OrderDetailItem {
  id: string;
  productId: string | null;
  productName: string;
  sku: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderStockMovement {
  id: string;
  productId: string;
  movementType: InventoryMovementType;
  quantityChange: number;
  stockAfter: number;
  notes: string | null;
  createdAt: string;
}

export interface OrderDetailInvoice {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  effectiveStatus: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  totalAmount: number;
  amountPaid: number;
}

export interface OrderDetailPayment {
  id: string;
  invoiceId: string | null;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  paidAt: string;
  notes: string | null;
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  channel: OrderChannel;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  notes: string | null;
  orderedAt: string;
  createdAt: string;
  updatedAt: string;
  hasActiveInvoice: boolean;
  hasBlockingPayment: boolean;
  activeInvoice: OrderDetailInvoice | null;
  payments: OrderDetailPayment[];
  completedPaymentsTotal: number;
  pendingPaymentsTotal: number;
  remainingCollectible: number;
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    instagramHandle: string | null;
    address: string | null;
  } | null;
  items: OrderDetailItem[];
  movements: OrderStockMovement[];
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,%()]/g, " ").trim();
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function normalizeOrderFilters(
  raw: Record<string, string | string[] | undefined>
): OrderListFilters {
  const query = typeof raw.q === "string" ? raw.q.trim().slice(0, 100) : "";
  const statusRaw = typeof raw.status === "string" ? raw.status : "all";
  const status: OrderStatusFilter = (
    ORDER_STATUSES as readonly string[]
  ).includes(statusRaw)
    ? (statusRaw as OrderStatus)
    : "all";

  const dateFromRaw =
    typeof raw.from === "string" ? raw.from.trim() : "";
  const dateToRaw = typeof raw.to === "string" ? raw.to.trim() : "";

  const dateFrom = isIsoDate(dateFromRaw) ? dateFromRaw : "";
  const dateTo = isIsoDate(dateToRaw) ? dateToRaw : "";

  const pageRaw = typeof raw.page === "string" ? Number(raw.page) : 1;
  const page =
    Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 1000) : 1;

  return { query, status, dateFrom, dateTo, page };
}

export async function getOrdersPageData(
  businessId: string,
  filters: OrderListFilters
): Promise<{
  orders: OrderListItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  error: string | null;
}> {
  const supabase = await createClient();

  const cleanSearch = sanitizePostgrestSearch(filters.query);
  let matchingCustomerIds: string[] = [];

  if (cleanSearch) {
    const { data: customerMatches } = await supabase
      .from("customers")
      .select("id")
      .eq("business_id", businessId)
      .ilike("name", `%${cleanSearch}%`)
      .limit(50);

    matchingCustomerIds = (customerMatches ?? []).map((c) => c.id);
  }

  let queryBuilder = supabase
    .from("orders")
    .select(
      `
      id,
      order_number,
      customer_id,
      channel,
      status,
      payment_status,
      total_amount,
      ordered_at,
      customer:customers (
        id,
        name
      )
    `,
      { count: "exact" }
    )
    .eq("business_id", businessId)
    .order("ordered_at", { ascending: false });

  if (cleanSearch) {
    if (matchingCustomerIds.length > 0) {
      queryBuilder = queryBuilder.or(
        `order_number.ilike.%${cleanSearch}%,customer_id.in.(${matchingCustomerIds.join(",")})`
      );
    } else {
      queryBuilder = queryBuilder.ilike("order_number", `%${cleanSearch}%`);
    }
  }

  if (filters.status !== "all") {
    queryBuilder = queryBuilder.eq("status", filters.status);
  }

  if (filters.dateFrom) {
    queryBuilder = queryBuilder.gte(
      "ordered_at",
      `${filters.dateFrom}T00:00:00.000Z`
    );
  }

  if (filters.dateTo) {
    queryBuilder = queryBuilder.lte(
      "ordered_at",
      `${filters.dateTo}T23:59:59.999Z`
    );
  }

  const from = (filters.page - 1) * ORDERS_PAGE_SIZE;
  const to = from + ORDERS_PAGE_SIZE - 1;

  const { data, count, error } = await queryBuilder.range(from, to);

  if (error) {
    return {
      orders: [],
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load orders right now. Please refresh and try again.",
    };
  }

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / ORDERS_PAGE_SIZE));

  const orders: OrderListItem[] = (data ?? []).map((row) => {
    const customerObj = Array.isArray(row.customer)
      ? row.customer[0]
      : row.customer;

    return {
      id: row.id,
      orderNumber: row.order_number,
      customerId: row.customer_id,
      customerName: customerObj?.name ?? null,
      channel: row.channel,
      status: row.status,
      paymentStatus: row.payment_status,
      totalAmount: Number(row.total_amount),
      orderedAt: row.ordered_at,
    };
  });

  return {
    orders,
    totalCount,
    totalPages,
    currentPage: Math.min(filters.page, totalPages),
    error: null,
  };
}

export async function getOrderFormOptions(businessId: string): Promise<{
  products: OrderFormProductOption[];
  customers: OrderFormCustomerOption[];
}> {
  const supabase = await createClient();

  const [productsRes, customersRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, sku, price, stock_quantity")
      .eq("business_id", businessId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("customers")
      .select("id, name, phone, instagram_handle")
      .eq("business_id", businessId)
      .order("name", { ascending: true }),
  ]);

  const products: OrderFormProductOption[] = (productsRes.data ?? []).map(
    (p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      price: Number(p.price),
      stockQuantity: p.stock_quantity,
    })
  );

  const customers: OrderFormCustomerOption[] = (customersRes.data ?? []).map(
    (c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      instagramHandle: c.instagram_handle,
    })
  );

  return { products, customers };
}

export async function getOrderDetailById(
  businessId: string,
  orderId: string
): Promise<OrderDetail | null> {
  if (!z.string().uuid().safeParse(orderId).success) {
    return null;
  }

  const supabase = await createClient();

  const [orderRes, itemsRes, movementsRes, invoiceRes, paymentRes] =
    await Promise.all([
    supabase
      .from("orders")
      .select(
        `
        id,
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
        ordered_at,
        created_at,
        updated_at,
        customer:customers (
          id,
          name,
          email,
          phone,
          instagram_handle,
          address
        )
      `
      )
      .eq("id", orderId)
      .eq("business_id", businessId)
      .maybeSingle(),
    supabase
      .from("order_items")
      .select("id, product_id, product_name, sku, quantity, unit_price, line_total")
      .eq("order_id", orderId)
      .eq("business_id", businessId)
      .order("created_at", { ascending: true }),
    supabase
      .from("inventory_movements")
      .select("id, product_id, movement_type, quantity_change, stock_after, notes, created_at")
      .eq("business_id", businessId)
      .eq("reference_type", "order")
      .eq("reference_id", orderId)
      .order("created_at", { ascending: false }),
    supabase
      .from("invoices")
      .select(
        "id, invoice_number, status, issue_date, due_date, total_amount, amount_paid"
      )
      .eq("business_id", businessId)
      .eq("order_id", orderId)
      .neq("status", "void")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("payments")
      .select(
        "id, invoice_id, amount, method, status, reference, paid_at, notes"
      )
      .eq("business_id", businessId)
      .eq("order_id", orderId)
      .order("paid_at", { ascending: false }),
  ]);

  if (orderRes.error || !orderRes.data) {
    return null;
  }

  const o = orderRes.data;
  const customerObj = Array.isArray(o.customer) ? o.customer[0] : o.customer;
  const invRow = invoiceRes.data;

  const payments: OrderDetailPayment[] = (paymentRes.data ?? []).map((p) => ({
    id: p.id,
    invoiceId: p.invoice_id,
    amount: Number(p.amount),
    method: p.method,
    status: p.status,
    reference: p.reference,
    paidAt: p.paid_at,
    notes: p.notes,
  }));

  const completedPaymentsTotal =
    Math.round(
      payments
        .filter((p) => p.status === "completed")
        .reduce((sum, p) => sum + p.amount, 0) * 100
    ) / 100;
  const pendingPaymentsTotal =
    Math.round(
      payments
        .filter((p) => p.status === "pending")
        .reduce((sum, p) => sum + p.amount, 0) * 100
    ) / 100;

  const activeInvoice: OrderDetailInvoice | null = invRow
    ? {
        id: invRow.id,
        invoiceNumber: invRow.invoice_number,
        status: invRow.status,
        effectiveStatus: getEffectiveInvoiceStatus(
          invRow.status,
          invRow.due_date
        ),
        issueDate: invRow.issue_date,
        dueDate: invRow.due_date,
        totalAmount: Number(invRow.total_amount),
        amountPaid: Number(invRow.amount_paid),
      }
    : null;

  const totalCap = activeInvoice
    ? activeInvoice.totalAmount
    : Number(o.total_amount);
  const remainingCollectible = Math.max(
    0,
    Math.round((totalCap - completedPaymentsTotal - pendingPaymentsTotal) * 100) /
      100
  );

  return {
    id: o.id,
    orderNumber: o.order_number,
    channel: o.channel,
    status: o.status,
    paymentStatus: o.payment_status,
    subtotal: Number(o.subtotal),
    discountAmount: Number(o.discount_amount),
    taxAmount: Number(o.tax_amount),
    shippingFee: Number(o.shipping_fee),
    totalAmount: Number(o.total_amount),
    notes: o.notes,
    orderedAt: o.ordered_at,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    hasActiveInvoice: Boolean(activeInvoice),
    hasBlockingPayment: payments.some(
      (p) => p.status === "pending" || p.status === "completed"
    ),
    activeInvoice,
    payments,
    completedPaymentsTotal,
    pendingPaymentsTotal,
    remainingCollectible,
    customer: customerObj
      ? {
          id: customerObj.id,
          name: customerObj.name,
          email: customerObj.email,
          phone: customerObj.phone,
          instagramHandle: customerObj.instagram_handle,
          address: customerObj.address,
        }
      : null,
    items: (itemsRes.data ?? []).map((item) => ({
      id: item.id,
      productId: item.product_id,
      productName: item.product_name,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: Number(item.unit_price),
      lineTotal: Number(item.line_total),
    })),
    movements: (movementsRes.data ?? []).map((mov) => ({
      id: mov.id,
      productId: mov.product_id,
      movementType: mov.movement_type,
      quantityChange: mov.quantity_change,
      stockAfter: mov.stock_after,
      notes: mov.notes,
      createdAt: mov.created_at,
    })),
  };
}
