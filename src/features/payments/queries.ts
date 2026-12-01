import "server-only";

import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PAYMENTS_PAGE_SIZE,
} from "@/features/payments/schemas";
import { createClient } from "@/lib/supabase/server";
import type { PaymentMethod, PaymentStatus } from "@/types/database";

export type PaymentMethodFilter = "all" | PaymentMethod;
export type PaymentStatusFilter = "all" | PaymentStatus;

export interface PaymentListFilters {
  query: string;
  method: PaymentMethodFilter;
  status: PaymentStatusFilter;
  dateFrom: string;
  dateTo: string;
  page: number;
}

export interface PaymentSummaryMetrics {
  totalCollected: number;
  pendingAmount: number;
  refundedTotal: number;
  pendingCount: number;
}

export interface PaymentListItem {
  id: string;
  orderId: string;
  orderNumber: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  customerId: string | null;
  customerName: string | null;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  paidAt: string;
  notes: string | null;
}

export interface PayableTargetOption {
  orderId: string;
  orderNumber: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  customerName: string | null;
  totalAmount: number;
  completedAmount: number;
  pendingAmount: number;
  remainingPayable: number;
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,%()]/g, " ").trim();
}

export function normalizePaymentFilters(
  raw: Record<string, string | string[] | undefined>
): PaymentListFilters {
  const query = typeof raw.q === "string" ? raw.q.trim().slice(0, 120) : "";

  const methodRaw = typeof raw.method === "string" ? raw.method : "all";
  const method: PaymentMethodFilter = (
    PAYMENT_METHODS as readonly string[]
  ).includes(methodRaw)
    ? (methodRaw as PaymentMethod)
    : "all";

  const statusRaw = typeof raw.status === "string" ? raw.status : "all";
  const status: PaymentStatusFilter = (
    PAYMENT_STATUSES as readonly string[]
  ).includes(statusRaw)
    ? (statusRaw as PaymentStatus)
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

  return { query, method, status, dateFrom, dateTo, page };
}

export async function getPaymentsPageData(
  businessId: string,
  filters: PaymentListFilters
): Promise<{
  payments: PaymentListItem[];
  summary: PaymentSummaryMetrics;
  totalCount: number;
  totalPages: number;
  currentPage: number;
  error: string | null;
}> {
  const supabase = await createClient();

  const summaryPromise = supabase
    .from("payments")
    .select("amount, status")
    .eq("business_id", businessId);

  let matchingOrderIds: string[] = [];
  let matchingInvoiceIds: string[] = [];
  const cleanSearch = sanitizePostgrestSearch(filters.query);

  if (cleanSearch) {
    const [custRes, ordRes, invRes] = await Promise.all([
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
      supabase
        .from("invoices")
        .select("id")
        .eq("business_id", businessId)
        .ilike("invoice_number", `%${cleanSearch}%`)
        .limit(50),
    ]);

    const custIds = (custRes.data ?? []).map((c) => c.id);
    let custOrderIds: string[] = [];
    if (custIds.length > 0) {
      const { data: custOrders } = await supabase
        .from("orders")
        .select("id")
        .eq("business_id", businessId)
        .in("customer_id", custIds)
        .limit(100);
      custOrderIds = (custOrders ?? []).map((o) => o.id);
    }

    matchingOrderIds = Array.from(
      new Set([...(ordRes.data ?? []).map((o) => o.id), ...custOrderIds])
    );
    matchingInvoiceIds = (invRes.data ?? []).map((i) => i.id);
  }

  let queryBuilder = supabase
    .from("payments")
    .select(
      `
      id,
      order_id,
      invoice_id,
      amount,
      method,
      status,
      reference,
      paid_at,
      notes,
      order:orders (
        order_number,
        customer_id,
        customer:customers (name)
      ),
      invoice:invoices (invoice_number)
    `,
      { count: "exact" }
    )
    .eq("business_id", businessId)
    .order("paid_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (cleanSearch) {
    const orParts = [`reference.ilike.%${cleanSearch}%`];
    if (matchingOrderIds.length > 0) {
      orParts.push(`order_id.in.(${matchingOrderIds.join(",")})`);
    }
    if (matchingInvoiceIds.length > 0) {
      orParts.push(`invoice_id.in.(${matchingInvoiceIds.join(",")})`);
    }
    queryBuilder = queryBuilder.or(orParts.join(","));
  }

  if (filters.method !== "all") {
    queryBuilder = queryBuilder.eq("method", filters.method);
  }

  if (filters.status !== "all") {
    queryBuilder = queryBuilder.eq("status", filters.status);
  }

  if (filters.dateFrom) {
    queryBuilder = queryBuilder.gte("paid_at", `${filters.dateFrom}T00:00:00.000Z`);
  }

  if (filters.dateTo) {
    queryBuilder = queryBuilder.lte("paid_at", `${filters.dateTo}T23:59:59.999Z`);
  }

  const from = (filters.page - 1) * PAYMENTS_PAGE_SIZE;
  const to = from + PAYMENTS_PAGE_SIZE - 1;

  const [summaryRes, listRes] = await Promise.all([
    summaryPromise,
    queryBuilder.range(from, to),
  ]);

  const summary: PaymentSummaryMetrics = {
    totalCollected: 0,
    pendingAmount: 0,
    refundedTotal: 0,
    pendingCount: 0,
  };

  for (const row of summaryRes.data ?? []) {
    const amt = Number(row.amount);
    if (row.status === "completed") {
      summary.totalCollected =
        Math.round((summary.totalCollected + amt) * 100) / 100;
    } else if (row.status === "pending") {
      summary.pendingAmount =
        Math.round((summary.pendingAmount + amt) * 100) / 100;
      summary.pendingCount += 1;
    } else if (row.status === "refunded") {
      summary.refundedTotal =
        Math.round((summary.refundedTotal + amt) * 100) / 100;
    }
  }

  if (listRes.error) {
    return {
      payments: [],
      summary,
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load payment records right now. Please try again.",
    };
  }

  const totalCount = listRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAYMENTS_PAGE_SIZE));

  const payments: PaymentListItem[] = (listRes.data ?? []).map((row) => {
    const orderObj = Array.isArray(row.order) ? row.order[0] : row.order;
    const customerRaw = orderObj?.customer;
    const customerObj = Array.isArray(customerRaw)
      ? customerRaw[0]
      : customerRaw;
    const invoiceObj = Array.isArray(row.invoice)
      ? row.invoice[0]
      : row.invoice;

    return {
      id: row.id,
      orderId: row.order_id,
      orderNumber: orderObj?.order_number ?? "Order",
      invoiceId: row.invoice_id,
      invoiceNumber: invoiceObj?.invoice_number ?? null,
      customerId: orderObj?.customer_id ?? null,
      customerName: customerObj?.name ?? null,
      amount: Number(row.amount),
      method: row.method,
      status: row.status,
      reference: row.reference,
      paidAt: row.paid_at,
      notes: row.notes,
    };
  });

  return {
    payments,
    summary,
    totalCount,
    totalPages,
    currentPage: Math.min(filters.page, totalPages),
    error: null,
  };
}

export async function getPayableTargets(
  businessId: string
): Promise<PayableTargetOption[]> {
  const supabase = await createClient();

  const [ordersRes, invoicesRes, paymentsRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `
        id,
        order_number,
        status,
        total_amount,
        customer:customers (name)
      `
      )
      .eq("business_id", businessId)
      .neq("status", "cancelled")
      .gt("total_amount", 0)
      .order("ordered_at", { ascending: false })
      .limit(100),
    supabase
      .from("invoices")
      .select("id, order_id, invoice_number, status, total_amount")
      .eq("business_id", businessId)
      .neq("status", "void"),
    supabase
      .from("payments")
      .select("order_id, amount, status")
      .eq("business_id", businessId)
      .in("status", ["completed", "pending"]),
  ]);

  const activeInvoiceByOrder = new Map<
    string,
    { id: string; invoiceNumber: string; status: string; totalAmount: number }
  >();
  for (const inv of invoicesRes.data ?? []) {
    activeInvoiceByOrder.set(inv.order_id, {
      id: inv.id,
      invoiceNumber: inv.invoice_number,
      status: inv.status,
      totalAmount: Number(inv.total_amount),
    });
  }

  const completedByOrder = new Map<string, number>();
  const pendingByOrder = new Map<string, number>();
  for (const pay of paymentsRes.data ?? []) {
    const amt = Number(pay.amount);
    if (pay.status === "completed") {
      completedByOrder.set(
        pay.order_id,
        Math.round(((completedByOrder.get(pay.order_id) ?? 0) + amt) * 100) /
          100
      );
    } else if (pay.status === "pending") {
      pendingByOrder.set(
        pay.order_id,
        Math.round(((pendingByOrder.get(pay.order_id) ?? 0) + amt) * 100) / 100
      );
    }
  }

  const targets: PayableTargetOption[] = [];
  for (const order of ordersRes.data ?? []) {
    const inv = activeInvoiceByOrder.get(order.id);
    // Orders with an unissued draft invoice cannot receive payments until issued or voided
    if (inv && inv.status === "draft") {
      continue;
    }

    const totalAmount = inv ? inv.totalAmount : Number(order.total_amount);
    const completedAmount = completedByOrder.get(order.id) ?? 0;
    const pendingAmount = pendingByOrder.get(order.id) ?? 0;
    const remainingPayable = Math.max(
      0,
      Math.round((totalAmount - completedAmount - pendingAmount) * 100) / 100
    );

    if (remainingPayable <= 0) {
      continue;
    }

    const customerObj = Array.isArray(order.customer)
      ? order.customer[0]
      : order.customer;

    targets.push({
      orderId: order.id,
      orderNumber: order.order_number,
      invoiceId: inv?.id ?? null,
      invoiceNumber: inv?.invoiceNumber ?? null,
      customerName: customerObj?.name ?? null,
      totalAmount,
      completedAmount,
      pendingAmount,
      remainingPayable,
    });
  }

  return targets;
}
