import "server-only";

import { z } from "zod";
import {
  calculateInvoiceBalance,
  getEffectiveInvoiceStatus,
  getTodayIsoDate,
  INVOICE_STATUSES,
  INVOICES_PAGE_SIZE,
} from "@/features/invoices/schemas";
import { createClient } from "@/lib/supabase/server";
import type {
  InvoiceStatus,
  OrderChannel,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database";

export type InvoiceStatusFilter = "all" | InvoiceStatus;

export interface InvoiceListFilters {
  query: string;
  status: InvoiceStatusFilter;
  dateFrom: string;
  dateTo: string;
  page: number;
}

export interface InvoiceSummaryMetrics {
  totalInvoiced: number;
  totalCollected: number;
  outstandingBalance: number;
  overdueCount: number;
}

export interface InvoiceListItem {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string | null;
  status: InvoiceStatus;
  effectiveStatus: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
}

export interface EligibleInvoiceOrderOption {
  id: string;
  orderNumber: string;
  channel: OrderChannel;
  status: OrderStatus;
  orderedAt: string;
  customerName: string | null;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  completedPaymentsTotal: number;
  pendingPaymentsTotal: number;
  items: Array<{
    id: string;
    productName: string;
    sku: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export interface InvoiceDetailPayment {
  id: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  paidAt: string;
  notes: string | null;
}

export interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  effectiveStatus: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  pendingReserved: number;
  remainingCollectible: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  business: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    currency: string;
  };
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    paymentStatus: OrderPaymentStatus;
    channel: OrderChannel;
    orderedAt: string;
  };
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    instagramHandle: string | null;
    address: string | null;
  } | null;
  items: Array<{
    id: string;
    productId: string | null;
    productName: string;
    sku: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  payments: InvoiceDetailPayment[];
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,%()]/g, " ").trim();
}

export function normalizeInvoiceFilters(
  raw: Record<string, string | string[] | undefined>
): InvoiceListFilters {
  const query = typeof raw.q === "string" ? raw.q.trim().slice(0, 120) : "";

  const statusRaw = typeof raw.status === "string" ? raw.status : "all";
  const status: InvoiceStatusFilter = (
    INVOICE_STATUSES as readonly string[]
  ).includes(statusRaw)
    ? (statusRaw as InvoiceStatus)
    : "all";

  const dateFrom =
    typeof raw.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.from)
      ? raw.from
      : "";
  const dateTo =
    typeof raw.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.to)
      ? raw.to
      : "";

  const pageRaw = typeof raw.page === "string" ? Number(raw.page) : 1;
  const page =
    Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 1000) : 1;

  return { query, status, dateFrom, dateTo, page };
}

export async function getInvoicesPageData(
  businessId: string,
  filters: InvoiceListFilters
): Promise<{
  invoices: InvoiceListItem[];
  summary: InvoiceSummaryMetrics;
  totalCount: number;
  totalPages: number;
  currentPage: number;
  error: string | null;
}> {
  const supabase = await createClient();
  const todayIso = getTodayIsoDate();

  const summaryPromise = supabase
    .from("invoices")
    .select("status, due_date, total_amount, amount_paid")
    .eq("business_id", businessId)
    .neq("status", "void");

  let matchingCustomerIds: string[] = [];
  let matchingOrderIds: string[] = [];
  const cleanSearch = sanitizePostgrestSearch(filters.query);

  if (cleanSearch) {
    const [custRes, ordRes] = await Promise.all([
      supabase
        .from("customers")
        .select("id")
        .eq("business_id", businessId)
        .ilike("name", `%${cleanSearch}%`)
        .limit(50),
      supabase
        .from("orders")
        .select("id")
        .eq("business_id", businessId)
        .ilike("order_number", `%${cleanSearch}%`)
        .limit(50),
    ]);
    matchingCustomerIds = (custRes.data ?? []).map((c) => c.id);
    matchingOrderIds = (ordRes.data ?? []).map((o) => o.id);
  }

  let queryBuilder = supabase
    .from("invoices")
    .select(
      `
      id,
      invoice_number,
      order_id,
      customer_id,
      status,
      issue_date,
      due_date,
      total_amount,
      amount_paid,
      order:orders (order_number),
      customer:customers (name)
    `,
      { count: "exact" }
    )
    .eq("business_id", businessId)
    .order("issue_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (cleanSearch) {
    const orParts = [`invoice_number.ilike.%${cleanSearch}%`];
    if (matchingCustomerIds.length > 0) {
      orParts.push(`customer_id.in.(${matchingCustomerIds.join(",")})`);
    }
    if (matchingOrderIds.length > 0) {
      orParts.push(`order_id.in.(${matchingOrderIds.join(",")})`);
    }
    queryBuilder = queryBuilder.or(orParts.join(","));
  }

  if (filters.status === "overdue") {
    queryBuilder = queryBuilder.or(
      `status.eq.overdue,and(status.in.(issued,partially_paid),due_date.lt.${todayIso})`
    );
  } else if (
    filters.status === "issued" ||
    filters.status === "partially_paid"
  ) {
    queryBuilder = queryBuilder
      .eq("status", filters.status)
      .or(`due_date.is.null,due_date.gte.${todayIso}`);
  } else if (filters.status !== "all") {
    queryBuilder = queryBuilder.eq("status", filters.status);
  }

  if (filters.dateFrom) {
    queryBuilder = queryBuilder.gte("issue_date", filters.dateFrom);
  }

  if (filters.dateTo) {
    queryBuilder = queryBuilder.lte("issue_date", filters.dateTo);
  }

  const from = (filters.page - 1) * INVOICES_PAGE_SIZE;
  const to = from + INVOICES_PAGE_SIZE - 1;

  const [summaryRes, listRes] = await Promise.all([
    summaryPromise,
    queryBuilder.range(from, to),
  ]);

  const summary: InvoiceSummaryMetrics = {
    totalInvoiced: 0,
    totalCollected: 0,
    outstandingBalance: 0,
    overdueCount: 0,
  };

  for (const row of summaryRes.data ?? []) {
    const effective = getEffectiveInvoiceStatus(
      row.status,
      row.due_date,
      todayIso
    );
    const total = Number(row.total_amount);
    const paid = Number(row.amount_paid);

    if (row.status !== "draft") {
      summary.totalInvoiced = Math.round((summary.totalInvoiced + total) * 100) / 100;
      summary.totalCollected = Math.round((summary.totalCollected + paid) * 100) / 100;
      summary.outstandingBalance =
        Math.round(
          (summary.outstandingBalance + Math.max(0, total - paid)) * 100
        ) / 100;
    }
    if (effective === "overdue") {
      summary.overdueCount += 1;
    }
  }

  if (listRes.error) {
    return {
      invoices: [],
      summary,
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load invoices right now. Please refresh and try again.",
    };
  }

  const totalCount = listRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / INVOICES_PAGE_SIZE));

  const invoices: InvoiceListItem[] = (listRes.data ?? []).map((row) => {
    const orderObj = Array.isArray(row.order) ? row.order[0] : row.order;
    const customerObj = Array.isArray(row.customer)
      ? row.customer[0]
      : row.customer;
    const totalAmount = Number(row.total_amount);
    const amountPaid = Number(row.amount_paid);

    return {
      id: row.id,
      invoiceNumber: row.invoice_number,
      orderId: row.order_id,
      orderNumber: orderObj?.order_number ?? "Order",
      customerId: row.customer_id,
      customerName: customerObj?.name ?? null,
      status: row.status,
      effectiveStatus: getEffectiveInvoiceStatus(
        row.status,
        row.due_date,
        todayIso
      ),
      issueDate: row.issue_date,
      dueDate: row.due_date,
      totalAmount,
      amountPaid,
      balanceDue: Math.max(0, Math.round((totalAmount - amountPaid) * 100) / 100),
    };
  });

  return {
    invoices,
    summary,
    totalCount,
    totalPages,
    currentPage: Math.min(filters.page, totalPages),
    error: null,
  };
}

export async function getEligibleOrdersForInvoicing(
  businessId: string
): Promise<EligibleInvoiceOrderOption[]> {
  const supabase = await createClient();

  const [ordersRes, activeInvoicesRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `
        id,
        order_number,
        channel,
        status,
        ordered_at,
        subtotal,
        discount_amount,
        tax_amount,
        shipping_fee,
        total_amount,
        customer:customers (name)
      `
      )
      .eq("business_id", businessId)
      .neq("status", "cancelled")
      .order("ordered_at", { ascending: false })
      .limit(100),
    supabase
      .from("invoices")
      .select("order_id")
      .eq("business_id", businessId)
      .neq("status", "void"),
  ]);

  const invoicedOrderIds = new Set(
    (activeInvoicesRes.data ?? []).map((row) => row.order_id)
  );

  const eligibleOrders = (ordersRes.data ?? []).filter(
    (order) => !invoicedOrderIds.has(order.id)
  );

  if (eligibleOrders.length === 0) {
    return [];
  }

  const eligibleIds = eligibleOrders.map((o) => o.id);

  const [itemsRes, paymentsRes] = await Promise.all([
    supabase
      .from("order_items")
      .select("id, order_id, product_name, sku, quantity, unit_price, line_total")
      .eq("business_id", businessId)
      .in("order_id", eligibleIds)
      .order("created_at", { ascending: true }),
    supabase
      .from("payments")
      .select("order_id, amount, status")
      .eq("business_id", businessId)
      .in("order_id", eligibleIds)
      .in("status", ["completed", "pending"]),
  ]);

  const itemsByOrder = new Map<
    string,
    EligibleInvoiceOrderOption["items"]
  >();
  for (const item of itemsRes.data ?? []) {
    const existing = itemsByOrder.get(item.order_id) ?? [];
    existing.push({
      id: item.id,
      productName: item.product_name,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: Number(item.unit_price),
      lineTotal: Number(item.line_total),
    });
    itemsByOrder.set(item.order_id, existing);
  }

  const paidByOrder = new Map<string, number>();
  const pendingByOrder = new Map<string, number>();
  for (const pay of paymentsRes.data ?? []) {
    const amt = Number(pay.amount);
    if (pay.status === "completed") {
      paidByOrder.set(
        pay.order_id,
        Math.round(((paidByOrder.get(pay.order_id) ?? 0) + amt) * 100) / 100
      );
    } else if (pay.status === "pending") {
      pendingByOrder.set(
        pay.order_id,
        Math.round(((pendingByOrder.get(pay.order_id) ?? 0) + amt) * 100) / 100
      );
    }
  }

  return eligibleOrders.map((o) => {
    const customerObj = Array.isArray(o.customer) ? o.customer[0] : o.customer;
    return {
      id: o.id,
      orderNumber: o.order_number,
      channel: o.channel,
      status: o.status,
      orderedAt: o.ordered_at,
      customerName: customerObj?.name ?? null,
      subtotal: Number(o.subtotal),
      discountAmount: Number(o.discount_amount),
      taxAmount: Number(o.tax_amount),
      shippingFee: Number(o.shipping_fee),
      totalAmount: Number(o.total_amount),
      completedPaymentsTotal: paidByOrder.get(o.id) ?? 0,
      pendingPaymentsTotal: pendingByOrder.get(o.id) ?? 0,
      items: itemsByOrder.get(o.id) ?? [],
    };
  });
}

export async function getInvoiceDetailById(
  businessId: string,
  invoiceId: string
): Promise<InvoiceDetail | null> {
  if (!z.string().uuid().safeParse(invoiceId).success) {
    return null;
  }

  const supabase = await createClient();

  const { data: inv, error: invErr } = await supabase
    .from("invoices")
    .select(
      `
      id,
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
      notes,
      created_at,
      updated_at,
      business:businesses (name, email, phone, address, currency),
      order:orders (id, order_number, status, payment_status, channel, ordered_at),
      customer:customers (id, name, email, phone, instagram_handle, address)
    `
    )
    .eq("id", invoiceId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (invErr || !inv) {
    return null;
  }

  const paymentFilter =
    inv.status === "void"
      ? `invoice_id.eq.${inv.id}`
      : `invoice_id.eq.${inv.id},and(order_id.eq.${inv.order_id},invoice_id.is.null)`;

  const [itemsRes, paymentsRes] = await Promise.all([
    supabase
      .from("order_items")
      .select("id, product_id, product_name, sku, quantity, unit_price, line_total")
      .eq("business_id", businessId)
      .eq("order_id", inv.order_id)
      .order("created_at", { ascending: true }),
    supabase
      .from("payments")
      .select("id, amount, method, status, reference, paid_at, notes")
      .eq("business_id", businessId)
      .or(paymentFilter)
      .order("paid_at", { ascending: false }),
  ]);

  const payments: InvoiceDetailPayment[] = (paymentsRes.data ?? []).map((p) => ({
    id: p.id,
    amount: Number(p.amount),
    method: p.method,
    status: p.status,
    reference: p.reference,
    paidAt: p.paid_at,
    notes: p.notes,
  }));

  const pendingAmount = payments
    .filter((p) => p.status === "pending")
    .reduce((sum, p) => sum + p.amount, 0);

  const totalAmount = Number(inv.total_amount);
  const amountPaid = Number(inv.amount_paid);
  const { balanceDue, pendingReserved, remainingCollectible } =
    calculateInvoiceBalance({
      totalAmount,
      amountPaid,
      pendingAmount,
    });

  const businessObj = Array.isArray(inv.business) ? inv.business[0] : inv.business;
  const orderObj = Array.isArray(inv.order) ? inv.order[0] : inv.order;
  const customerObj = Array.isArray(inv.customer) ? inv.customer[0] : inv.customer;

  return {
    id: inv.id,
    invoiceNumber: inv.invoice_number,
    status: inv.status,
    effectiveStatus: getEffectiveInvoiceStatus(inv.status, inv.due_date),
    issueDate: inv.issue_date,
    dueDate: inv.due_date,
    subtotal: Number(inv.subtotal),
    discountAmount: Number(inv.discount_amount),
    taxAmount: Number(inv.tax_amount),
    shippingFee: Number(inv.shipping_fee),
    totalAmount,
    amountPaid,
    balanceDue,
    pendingReserved,
    remainingCollectible,
    notes: inv.notes,
    createdAt: inv.created_at,
    updatedAt: inv.updated_at,
    business: {
      name: businessObj?.name ?? "Business",
      email: businessObj?.email ?? null,
      phone: businessObj?.phone ?? null,
      address: businessObj?.address ?? null,
      currency: businessObj?.currency ?? "USD",
    },
    order: {
      id: orderObj?.id ?? inv.order_id,
      orderNumber: orderObj?.order_number ?? "Order",
      status: orderObj?.status ?? "pending",
      paymentStatus: orderObj?.payment_status ?? "unpaid",
      channel: orderObj?.channel ?? "other",
      orderedAt: orderObj?.ordered_at ?? inv.created_at,
    },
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
    payments,
  };
}
