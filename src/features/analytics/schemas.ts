import type {
  OrderChannel,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database";

export type AnalyticsPreset = "7d" | "30d" | "90d" | "ytd" | "custom";
export type AnalyticsChannelFilter = "all" | OrderChannel;

export const ANALYTICS_PRESETS: ReadonlyArray<{
  value: Exclude<AnalyticsPreset, "custom">;
  label: string;
}> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "ytd", label: "Year to date" },
];

export const ORDER_CHANNEL_OPTIONS: readonly OrderChannel[] = [
  "instagram",
  "whatsapp",
  "website",
  "in_person",
  "other",
];

const CHANNEL_LABELS: Record<OrderChannel, string> = {
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  website: "Website",
  in_person: "In-Person",
  other: "Other",
};

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  card: "Card",
  mobile_wallet: "Mobile Wallet",
  payment_link: "Payment Link",
  other: "Other",
};

export interface AnalyticsFilters {
  preset: AnalyticsPreset;
  dateFrom: string;
  dateTo: string;
  channel: AnalyticsChannelFilter;
  rangeLabel: string;
}

export interface AnalyticsOrderInput {
  id: string;
  customerId: string | null;
  customerName: string | null;
  channel: OrderChannel;
  status: OrderStatus;
  totalAmount: number;
  orderedAt: string;
}

export interface AnalyticsPaymentInput {
  id: string;
  orderId: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paidAt: string;
}

export interface AnalyticsOrderItemInput {
  productId: string | null;
  productName: string;
  sku: string | null;
  categoryName: string;
  quantity: number;
  lineTotal: number;
  costPrice: number | null;
}

export interface DailyRevenuePoint {
  date: string;
  label: string;
  bookedRevenue: number;
  collectedPayments: number;
  orderCount: number;
}

export interface ChannelPerformancePoint {
  channel: OrderChannel;
  label: string;
  ordersCount: number;
  revenue: number;
  sharePercent: number;
}

export interface TopProductPerformance {
  key: string;
  productId: string | null;
  name: string;
  sku: string | null;
  categoryName: string;
  unitsSold: number;
  revenue: number;
  costTotal: number | null;
  grossProfit: number | null;
}

export interface PaymentMethodBreakdownPoint {
  method: PaymentMethod;
  label: string;
  count: number;
  amount: number;
}

export interface OrderStatusBreakdownPoint {
  status: OrderStatus;
  label: string;
  count: number;
  revenue: number;
}

export interface TopCustomerPoint {
  customerId: string | null;
  name: string;
  ordersCount: number;
  totalSpend: number;
}

function toIsoDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDateString(date);
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function resolveAnalyticsFilters(
  raw: Record<string, string | string[] | undefined>,
  now = new Date()
): AnalyticsFilters {
  const todayIso = toIsoDateString(now);

  const channelRaw = typeof raw.channel === "string" ? raw.channel : "all";
  const channel: AnalyticsChannelFilter = (
    ORDER_CHANNEL_OPTIONS as readonly string[]
  ).includes(channelRaw)
    ? (channelRaw as OrderChannel)
    : "all";

  const fromRaw =
    typeof raw.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.from)
      ? raw.from
      : "";
  const toRaw =
    typeof raw.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.to)
      ? raw.to
      : "";

  const presetRaw = typeof raw.range === "string" ? raw.range : "";

  if (fromRaw && toRaw) {
    const [dateFrom, dateTo] =
      fromRaw <= toRaw ? [fromRaw, toRaw] : [toRaw, fromRaw];
    return {
      preset: "custom",
      dateFrom,
      dateTo,
      channel,
      rangeLabel: `${dateFrom} to ${dateTo}`,
    };
  }

  if (presetRaw === "7d") {
    return {
      preset: "7d",
      dateFrom: addUtcDays(todayIso, -6),
      dateTo: todayIso,
      channel,
      rangeLabel: "Last 7 days",
    };
  }

  if (presetRaw === "90d") {
    return {
      preset: "90d",
      dateFrom: addUtcDays(todayIso, -89),
      dateTo: todayIso,
      channel,
      rangeLabel: "Last 90 days",
    };
  }

  if (presetRaw === "ytd") {
    return {
      preset: "ytd",
      dateFrom: `${todayIso.slice(0, 4)}-01-01`,
      dateTo: todayIso,
      channel,
      rangeLabel: "Year to date",
    };
  }

  return {
    preset: "30d",
    dateFrom: addUtcDays(todayIso, -29),
    dateTo: todayIso,
    channel,
    rangeLabel: "Last 30 days",
  };
}

export function buildDailySeries(
  orders: AnalyticsOrderInput[],
  payments: AnalyticsPaymentInput[],
  dateFrom: string,
  dateTo: string
): DailyRevenuePoint[] {
  const buckets = new Map<
    string,
    { bookedRevenue: number; collectedPayments: number; orderCount: number }
  >();

  let cursor = dateFrom;
  let guard = 0;
  while (cursor <= dateTo && guard < 400) {
    buckets.set(cursor, {
      bookedRevenue: 0,
      collectedPayments: 0,
      orderCount: 0,
    });
    cursor = addUtcDays(cursor, 1);
    guard += 1;
  }

  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const day = order.orderedAt.slice(0, 10);
    const bucket = buckets.get(day);
    if (!bucket) continue;
    bucket.bookedRevenue = roundMoney(bucket.bookedRevenue + order.totalAmount);
    bucket.orderCount += 1;
  }

  for (const payment of payments) {
    if (payment.status !== "completed") continue;
    const day = payment.paidAt.slice(0, 10);
    const bucket = buckets.get(day);
    if (!bucket) continue;
    bucket.collectedPayments = roundMoney(
      bucket.collectedPayments + payment.amount
    );
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  return Array.from(buckets.entries()).map(([date, stats]) => ({
    date,
    label: formatter.format(new Date(`${date}T00:00:00.000Z`)),
    bookedRevenue: stats.bookedRevenue,
    collectedPayments: stats.collectedPayments,
    orderCount: stats.orderCount,
  }));
}

export function aggregateChannelBreakdown(
  orders: AnalyticsOrderInput[]
): ChannelPerformancePoint[] {
  const stats = new Map<OrderChannel, { ordersCount: number; revenue: number }>();
  for (const ch of ORDER_CHANNEL_OPTIONS) {
    stats.set(ch, { ordersCount: 0, revenue: 0 });
  }

  let totalRevenue = 0;
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const current = stats.get(order.channel) ?? { ordersCount: 0, revenue: 0 };
    current.ordersCount += 1;
    current.revenue = roundMoney(current.revenue + order.totalAmount);
    stats.set(order.channel, current);
    totalRevenue = roundMoney(totalRevenue + order.totalAmount);
  }

  return Array.from(stats.entries())
    .map(([channel, val]) => ({
      channel,
      label: CHANNEL_LABELS[channel],
      ordersCount: val.ordersCount,
      revenue: val.revenue,
      sharePercent:
        totalRevenue > 0
          ? Math.round((val.revenue / totalRevenue) * 1000) / 10
          : 0,
    }))
    .filter((row) => row.ordersCount > 0 || row.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue || b.ordersCount - a.ordersCount);
}

export function aggregateTopProducts(
  items: AnalyticsOrderItemInput[],
  limit = 8
): TopProductPerformance[] {
  const grouped = new Map<
    string,
    {
      productId: string | null;
      name: string;
      sku: string | null;
      categoryName: string;
      unitsSold: number;
      revenue: number;
      costTotal: number;
      hasAllCosts: boolean;
    }
  >();

  for (const item of items) {
    const key = item.productId ?? `snapshot:${item.productName}:${item.sku ?? ""}`;
    const current = grouped.get(key) ?? {
      productId: item.productId,
      name: item.productName,
      sku: item.sku,
      categoryName: item.categoryName,
      unitsSold: 0,
      revenue: 0,
      costTotal: 0,
      hasAllCosts: item.costPrice !== null,
    };

    current.unitsSold += item.quantity;
    current.revenue = roundMoney(current.revenue + item.lineTotal);
    if (item.costPrice !== null && current.hasAllCosts) {
      current.costTotal = roundMoney(
        current.costTotal + item.costPrice * item.quantity
      );
    } else {
      current.hasAllCosts = false;
    }

    grouped.set(key, current);
  }

  return Array.from(grouped.entries())
    .map(([key, row]) => ({
      key,
      productId: row.productId,
      name: row.name,
      sku: row.sku,
      categoryName: row.categoryName,
      unitsSold: row.unitsSold,
      revenue: row.revenue,
      costTotal: row.hasAllCosts ? row.costTotal : null,
      grossProfit: row.hasAllCosts
        ? roundMoney(row.revenue - row.costTotal)
        : null,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold)
    .slice(0, limit);
}

export function aggregatePaymentMethods(
  payments: AnalyticsPaymentInput[]
): PaymentMethodBreakdownPoint[] {
  const map = new Map<PaymentMethod, { count: number; amount: number }>();

  for (const payment of payments) {
    if (payment.status !== "completed") continue;
    const current = map.get(payment.method) ?? { count: 0, amount: 0 };
    current.count += 1;
    current.amount = roundMoney(current.amount + payment.amount);
    map.set(payment.method, current);
  }

  return Array.from(map.entries())
    .map(([method, stats]) => ({
      method,
      label: METHOD_LABELS[method] ?? method,
      count: stats.count,
      amount: stats.amount,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function aggregateOrderStatuses(
  orders: AnalyticsOrderInput[]
): OrderStatusBreakdownPoint[] {
  const map = new Map<OrderStatus, { count: number; revenue: number }>();

  for (const order of orders) {
    const current = map.get(order.status) ?? { count: 0, revenue: 0 };
    current.count += 1;
    current.revenue = roundMoney(current.revenue + order.totalAmount);
    map.set(order.status, current);
  }

  const orderSeq: readonly OrderStatus[] = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
  ];

  return orderSeq
    .filter((st) => map.has(st))
    .map((status) => {
      const val = map.get(status)!;
      return {
        status,
        label: status.charAt(0).toUpperCase() + status.slice(1),
        count: val.count,
        revenue: val.revenue,
      };
    });
}

export function aggregateTopCustomers(
  orders: AnalyticsOrderInput[],
  limit = 6
): TopCustomerPoint[] {
  const map = new Map<
    string,
    { customerId: string | null; name: string; ordersCount: number; totalSpend: number }
  >();

  for (const order of orders) {
    if (order.status === "cancelled" || !order.customerId) continue;
    const current = map.get(order.customerId) ?? {
      customerId: order.customerId,
      name: order.customerName ?? "Customer",
      ordersCount: 0,
      totalSpend: 0,
    };
    current.ordersCount += 1;
    current.totalSpend = roundMoney(current.totalSpend + order.totalAmount);
    map.set(order.customerId, current);
  }

  return Array.from(map.values())
    .sort((a, b) => b.totalSpend - a.totalSpend || b.ordersCount - a.ordersCount)
    .slice(0, limit);
}
