import "server-only";

import { getEffectiveInvoiceStatus, getTodayIsoDate } from "@/features/invoices/schemas";
import { createClient } from "@/lib/supabase/server";
import type { PaymentMethod, PaymentStatus } from "@/types/database";

export interface DashboardRecentPayment {
  id: string;
  orderId: string;
  orderNumber: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  customerName: string | null;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paidAt: string;
}

export interface DashboardFinanceSummary {
  totalCollected: number;
  outstandingInvoicesAmount: number;
  outstandingInvoicesCount: number;
  overdueInvoicesCount: number;
  pendingPaymentsAmount: number;
  pendingPaymentsCount: number;
  activeOrdersCount: number;
  recentPayments: DashboardRecentPayment[];
}

export async function getDashboardFinanceSummary(
  businessId: string
): Promise<DashboardFinanceSummary> {
  const supabase = await createClient();
  const todayIso = getTodayIsoDate();

  const [invoicesRes, paymentsSummaryRes, recentPaymentsRes, ordersCountRes] =
    await Promise.all([
      supabase
        .from("invoices")
        .select("status, due_date, total_amount, amount_paid")
        .eq("business_id", businessId)
        .neq("status", "void"),
      supabase
        .from("payments")
        .select("amount, status")
        .eq("business_id", businessId)
        .in("status", ["completed", "pending"]),
      supabase
        .from("payments")
        .select(
          `
          id,
          order_id,
          invoice_id,
          amount,
          method,
          status,
          paid_at,
          order:orders (
            order_number,
            customer:customers (name)
          ),
          invoice:invoices (invoice_number)
        `
        )
        .eq("business_id", businessId)
        .order("paid_at", { ascending: false })
        .limit(6),
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .neq("status", "cancelled"),
    ]);

  let outstandingInvoicesAmount = 0;
  let outstandingInvoicesCount = 0;
  let overdueInvoicesCount = 0;

  for (const inv of invoicesRes.data ?? []) {
    const effective = getEffectiveInvoiceStatus(
      inv.status,
      inv.due_date,
      todayIso
    );
    const total = Number(inv.total_amount);
    const paid = Number(inv.amount_paid);
    const remaining = Math.max(0, Math.round((total - paid) * 100) / 100);

    if (inv.status !== "draft" && remaining > 0) {
      outstandingInvoicesAmount =
        Math.round((outstandingInvoicesAmount + remaining) * 100) / 100;
      outstandingInvoicesCount += 1;
    }
    if (effective === "overdue") {
      overdueInvoicesCount += 1;
    }
  }

  let totalCollected = 0;
  let pendingPaymentsAmount = 0;
  let pendingPaymentsCount = 0;

  for (const p of paymentsSummaryRes.data ?? []) {
    const amt = Number(p.amount);
    if (p.status === "completed") {
      totalCollected = Math.round((totalCollected + amt) * 100) / 100;
    } else if (p.status === "pending") {
      pendingPaymentsAmount =
        Math.round((pendingPaymentsAmount + amt) * 100) / 100;
      pendingPaymentsCount += 1;
    }
  }

  const recentPayments: DashboardRecentPayment[] = (
    recentPaymentsRes.data ?? []
  ).map((row) => {
    const orderObj = Array.isArray(row.order) ? row.order[0] : row.order;
    const custRaw = orderObj?.customer;
    const custObj = Array.isArray(custRaw) ? custRaw[0] : custRaw;
    const invObj = Array.isArray(row.invoice) ? row.invoice[0] : row.invoice;

    return {
      id: row.id,
      orderId: row.order_id,
      orderNumber: orderObj?.order_number ?? "Order",
      invoiceId: row.invoice_id,
      invoiceNumber: invObj?.invoice_number ?? null,
      customerName: custObj?.name ?? null,
      amount: Number(row.amount),
      method: row.method,
      status: row.status,
      paidAt: row.paid_at,
    };
  });

  return {
    totalCollected,
    outstandingInvoicesAmount,
    outstandingInvoicesCount,
    overdueInvoicesCount,
    pendingPaymentsAmount,
    pendingPaymentsCount,
    activeOrdersCount: ordersCountRes.count ?? 0,
    recentPayments,
  };
}
