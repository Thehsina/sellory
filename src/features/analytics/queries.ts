import "server-only";

import {
  aggregateChannelBreakdown,
  aggregateOrderStatuses,
  aggregatePaymentMethods,
  aggregateTopCustomers,
  aggregateTopProducts,
  buildDailySeries,
  roundMoney,
  type AnalyticsFilters,
  type AnalyticsOrderInput,
  type AnalyticsOrderItemInput,
  type AnalyticsPaymentInput,
  type ChannelPerformancePoint,
  type DailyRevenuePoint,
  type OrderStatusBreakdownPoint,
  type PaymentMethodBreakdownPoint,
  type TopCustomerPoint,
  type TopProductPerformance,
} from "@/features/analytics/schemas";
import { getEffectiveInvoiceStatus } from "@/features/invoices/schemas";
import { createClient } from "@/lib/supabase/server";

export interface AnalyticsKpis {
  bookedRevenue: number;
  collectedPayments: number;
  refundedAmount: number;
  totalOrders: number;
  cancelledOrders: number;
  averageOrderValue: number;
  collectionRatePercent: number;
  openReceivablesAmount: number;
  overdueInvoicesCount: number;
}

export interface AnalyticsPageData {
  kpis: AnalyticsKpis;
  dailySeries: DailyRevenuePoint[];
  channels: ChannelPerformancePoint[];
  topProducts: TopProductPerformance[];
  paymentMethods: PaymentMethodBreakdownPoint[];
  orderStatuses: OrderStatusBreakdownPoint[];
  topCustomers: TopCustomerPoint[];
  error: string | null;
}

export async function getAnalyticsPageData(
  businessId: string,
  filters: AnalyticsFilters
): Promise<AnalyticsPageData> {
  const supabase = await createClient();

  const fromTs = `${filters.dateFrom}T00:00:00.000Z`;
  const toTs = `${filters.dateTo}T23:59:59.999Z`;

  let ordersQuery = supabase
    .from("orders")
    .select(
      `
      id,
      customer_id,
      channel,
      status,
      total_amount,
      ordered_at,
      customer:customers (name)
    `
    )
    .eq("business_id", businessId)
    .gte("ordered_at", fromTs)
    .lte("ordered_at", toTs)
    .order("ordered_at", { ascending: true });

  if (filters.channel !== "all") {
    ordersQuery = ordersQuery.eq("channel", filters.channel);
  }

  const paymentsQuery = supabase
    .from("payments")
    .select(
      `
      id,
      order_id,
      amount,
      method,
      status,
      paid_at,
      order:orders (channel)
    `
    )
    .eq("business_id", businessId)
    .gte("paid_at", fromTs)
    .lte("paid_at", toTs)
    .order("paid_at", { ascending: true });

  const invoicesQuery = supabase
    .from("invoices")
    .select("status, due_date, total_amount, amount_paid")
    .eq("business_id", businessId)
    .neq("status", "void");

  const [ordersRes, paymentsRes, invoicesRes] = await Promise.all([
    ordersQuery,
    paymentsQuery,
    invoicesQuery,
  ]);

  if (ordersRes.error || paymentsRes.error || invoicesRes.error) {
    return {
      kpis: {
        bookedRevenue: 0,
        collectedPayments: 0,
        refundedAmount: 0,
        totalOrders: 0,
        cancelledOrders: 0,
        averageOrderValue: 0,
        collectionRatePercent: 0,
        openReceivablesAmount: 0,
        overdueInvoicesCount: 0,
      },
      dailySeries: [],
      channels: [],
      topProducts: [],
      paymentMethods: [],
      orderStatuses: [],
      topCustomers: [],
      error: "Unable to load analytics data right now. Please try again.",
    };
  }

  const orders: AnalyticsOrderInput[] = (ordersRes.data ?? []).map((row) => {
    const customerObj = Array.isArray(row.customer)
      ? row.customer[0]
      : row.customer;
    return {
      id: row.id,
      customerId: row.customer_id,
      customerName: customerObj?.name ?? null,
      channel: row.channel,
      status: row.status,
      totalAmount: Number(row.total_amount),
      orderedAt: row.ordered_at,
    };
  });

  const payments: AnalyticsPaymentInput[] = [];
  for (const row of paymentsRes.data ?? []) {
    const orderObj = Array.isArray(row.order) ? row.order[0] : row.order;
    if (
      filters.channel !== "all" &&
      orderObj?.channel !== filters.channel
    ) {
      continue;
    }
    payments.push({
      id: row.id,
      orderId: row.order_id,
      amount: Number(row.amount),
      method: row.method,
      status: row.status,
      paidAt: row.paid_at,
    });
  }

  const activeOrderIds = orders
    .filter((o) => o.status !== "cancelled")
    .map((o) => o.id);

  let orderItems: AnalyticsOrderItemInput[] = [];

  if (activeOrderIds.length > 0) {
    const { data: itemsData } = await supabase
      .from("order_items")
      .select(
        `
        product_id,
        product_name,
        sku,
        quantity,
        line_total,
        product:products (
          cost_price,
          category:product_categories (name)
        )
      `
      )
      .eq("business_id", businessId)
      .in("order_id", activeOrderIds);

    orderItems = (itemsData ?? []).map((item) => {
      const prodObj = Array.isArray(item.product)
        ? item.product[0]
        : item.product;
      const catRaw = prodObj?.category;
      const catObj = Array.isArray(catRaw) ? catRaw[0] : catRaw;
      return {
        productId: item.product_id,
        productName: item.product_name,
        sku: item.sku,
        categoryName: catObj?.name ?? "Uncategorized",
        quantity: item.quantity,
        lineTotal: Number(item.line_total),
        costPrice:
          prodObj?.cost_price !== null && prodObj?.cost_price !== undefined
            ? Number(prodObj.cost_price)
            : null,
      };
    });
  }

  const activeOrders = orders.filter((o) => o.status !== "cancelled");
  const cancelledOrders = orders.length - activeOrders.length;

  const bookedRevenue = roundMoney(
    activeOrders.reduce((sum, o) => sum + o.totalAmount, 0)
  );
  const collectedPayments = roundMoney(
    payments
      .filter((p) => p.status === "completed")
      .reduce((sum, p) => sum + p.amount, 0)
  );
  const refundedAmount = roundMoney(
    payments
      .filter((p) => p.status === "refunded")
      .reduce((sum, p) => sum + p.amount, 0)
  );

  const averageOrderValue =
    activeOrders.length > 0
      ? roundMoney(bookedRevenue / activeOrders.length)
      : 0;
  const collectionRatePercent =
    bookedRevenue > 0
      ? Math.min(100, Math.round((collectedPayments / bookedRevenue) * 1000) / 10)
      : 0;

  let openReceivablesAmount = 0;
  let overdueInvoicesCount = 0;
  for (const inv of invoicesRes.data ?? []) {
    const effective = getEffectiveInvoiceStatus(inv.status, inv.due_date);
    if (inv.status !== "draft") {
      openReceivablesAmount = roundMoney(
        openReceivablesAmount +
          Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid))
      );
    }
    if (effective === "overdue") {
      overdueInvoicesCount += 1;
    }
  }

  return {
    kpis: {
      bookedRevenue,
      collectedPayments,
      refundedAmount,
      totalOrders: activeOrders.length,
      cancelledOrders,
      averageOrderValue,
      collectionRatePercent,
      openReceivablesAmount,
      overdueInvoicesCount,
    },
    dailySeries: buildDailySeries(
      orders,
      payments,
      filters.dateFrom,
      filters.dateTo
    ),
    channels: aggregateChannelBreakdown(orders),
    topProducts: aggregateTopProducts(orderItems, 8),
    paymentMethods: aggregatePaymentMethods(payments),
    orderStatuses: aggregateOrderStatuses(orders),
    topCustomers: aggregateTopCustomers(orders, 6),
    error: null,
  };
}
