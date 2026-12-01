import "server-only";

import { z } from "zod";
import { CUSTOMERS_PAGE_SIZE } from "@/features/customers/schemas";
import { getEffectiveInvoiceStatus } from "@/features/invoices/schemas";
import { createClient } from "@/lib/supabase/server";
import type {
  InvoiceStatus,
  OrderChannel,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database";

export interface CustomerListFilters {
  query: string;
  page: number;
}

export interface CustomerListItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  instagramHandle: string | null;
  whatsappNumber: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerOrderItem {
  id: string;
  orderNumber: string;
  channel: OrderChannel;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  totalAmount: number;
  orderedAt: string;
}

export interface CustomerInvoiceItem {
  id: string;
  invoiceNumber: string;
  orderId: string;
  effectiveStatus: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
}

export interface CustomerPaymentItem {
  id: string;
  orderId: string;
  invoiceId: string | null;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  paidAt: string;
}

export interface CustomerDetail extends CustomerListItem {
  notes: string | null;
  totalOrders: number;
  lifetimeSpend: number;
  totalCollected: number;
  outstandingInvoicesTotal: number;
  recentOrders: CustomerOrderItem[];
  recentInvoices: CustomerInvoiceItem[];
  recentPayments: CustomerPaymentItem[];
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,%()]/g, " ").trim();
}

export function normalizeCustomerFilters(
  raw: Record<string, string | string[] | undefined>
): CustomerListFilters {
  const query = typeof raw.q === "string" ? raw.q.trim().slice(0, 100) : "";
  const pageRaw = typeof raw.page === "string" ? Number(raw.page) : 1;
  const page =
    Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 1000) : 1;

  return { query, page };
}

export async function getCustomersPageData(
  businessId: string,
  filters: CustomerListFilters
): Promise<{
  customers: CustomerListItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  error: string | null;
}> {
  const supabase = await createClient();

  let queryBuilder = supabase
    .from("customers")
    .select(
      "id, name, email, phone, instagram_handle, whatsapp_number, address, created_at, updated_at",
      { count: "exact" }
    )
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });

  const cleanSearch = sanitizePostgrestSearch(filters.query);
  if (cleanSearch) {
    queryBuilder = queryBuilder.or(
      `name.ilike.%${cleanSearch}%,phone.ilike.%${cleanSearch}%,email.ilike.%${cleanSearch}%,instagram_handle.ilike.%${cleanSearch}%,whatsapp_number.ilike.%${cleanSearch}%`
    );
  }

  const from = (filters.page - 1) * CUSTOMERS_PAGE_SIZE;
  const to = from + CUSTOMERS_PAGE_SIZE - 1;

  const { data, count, error } = await queryBuilder.range(from, to);

  if (error) {
    return {
      customers: [],
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load customers right now. Please refresh and try again.",
    };
  }

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / CUSTOMERS_PAGE_SIZE));

  const customers: CustomerListItem[] = (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    instagramHandle: row.instagram_handle,
    whatsappNumber: row.whatsapp_number,
    address: row.address,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return {
    customers,
    totalCount,
    totalPages,
    currentPage: Math.min(filters.page, totalPages),
    error: null,
  };
}

export async function getCustomerDetailById(
  businessId: string,
  customerId: string
): Promise<CustomerDetail | null> {
  if (!z.string().uuid().safeParse(customerId).success) {
    return null;
  }

  const supabase = await createClient();

  const [customerRes, ordersRes, invoicesRes] = await Promise.all([
    supabase
      .from("customers")
      .select(
        "id, name, email, phone, instagram_handle, whatsapp_number, address, notes, created_at, updated_at"
      )
      .eq("id", customerId)
      .eq("business_id", businessId)
      .maybeSingle(),
    supabase
      .from("orders")
      .select(
        "id, order_number, channel, status, payment_status, total_amount, ordered_at"
      )
      .eq("business_id", businessId)
      .eq("customer_id", customerId)
      .order("ordered_at", { ascending: false }),
    supabase
      .from("invoices")
      .select(
        "id, invoice_number, order_id, status, issue_date, due_date, total_amount, amount_paid"
      )
      .eq("business_id", businessId)
      .eq("customer_id", customerId)
      .order("issue_date", { ascending: false }),
  ]);

  if (customerRes.error || !customerRes.data) {
    return null;
  }

  const allOrders = ordersRes.data ?? [];
  const allOrderIds = allOrders.map((o) => o.id);

  let paymentRows: Array<{
    id: string;
    order_id: string;
    invoice_id: string | null;
    amount: number;
    method: PaymentMethod;
    status: PaymentStatus;
    reference: string | null;
    paid_at: string;
  }> = [];

  if (allOrderIds.length > 0) {
    const { data: paymentsData } = await supabase
      .from("payments")
      .select(
        "id, order_id, invoice_id, amount, method, status, reference, paid_at"
      )
      .eq("business_id", businessId)
      .in("order_id", allOrderIds)
      .order("paid_at", { ascending: false })
      .limit(50);

    paymentRows = paymentsData ?? [];
  }

  let lifetimeSpend = 0;

  for (const order of allOrders) {
    if (order.status !== "cancelled") {
      lifetimeSpend += Number(order.total_amount);
    }
  }

  let totalCollected = 0;
  for (const pay of paymentRows) {
    if (pay.status === "completed") {
      totalCollected =
        Math.round((totalCollected + Number(pay.amount)) * 100) / 100;
    }
  }

  let outstandingInvoicesTotal = 0;
  const recentInvoices: CustomerInvoiceItem[] = (invoicesRes.data ?? []).map(
    (inv) => {
      const total = Number(inv.total_amount);
      const paid = Number(inv.amount_paid);
      const balanceDue =
        inv.status === "void"
          ? 0
          : Math.max(0, Math.round((total - paid) * 100) / 100);
      if (inv.status !== "void" && inv.status !== "draft") {
        outstandingInvoicesTotal =
          Math.round((outstandingInvoicesTotal + balanceDue) * 100) / 100;
      }
      return {
        id: inv.id,
        invoiceNumber: inv.invoice_number,
        orderId: inv.order_id,
        effectiveStatus: getEffectiveInvoiceStatus(inv.status, inv.due_date),
        issueDate: inv.issue_date,
        dueDate: inv.due_date,
        totalAmount: total,
        amountPaid: paid,
        balanceDue,
      };
    }
  );

  const recentPayments: CustomerPaymentItem[] = paymentRows
    .slice(0, 25)
    .map((p) => ({
      id: p.id,
      orderId: p.order_id,
      invoiceId: p.invoice_id,
      amount: Number(p.amount),
      method: p.method,
      status: p.status,
      reference: p.reference,
      paidAt: p.paid_at,
    }));

  const recentOrders: CustomerOrderItem[] = allOrders
    .slice(0, 25)
    .map((order) => ({
      id: order.id,
      orderNumber: order.order_number,
      channel: order.channel,
      status: order.status,
      paymentStatus: order.payment_status,
      totalAmount: Number(order.total_amount),
      orderedAt: order.ordered_at,
    }));

  const c = customerRes.data;

  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    instagramHandle: c.instagram_handle,
    whatsappNumber: c.whatsapp_number,
    address: c.address,
    notes: c.notes,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    totalOrders: allOrders.length,
    lifetimeSpend,
    totalCollected,
    outstandingInvoicesTotal,
    recentOrders,
    recentInvoices: recentInvoices.slice(0, 25),
    recentPayments,
  };
}
