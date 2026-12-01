import { z } from "zod";
import type { OrderChannel, OrderStatus } from "@/types/database";

export const ORDERS_PAGE_SIZE = 10;

export const ORDER_CHANNELS: readonly OrderChannel[] = [
  "instagram",
  "whatsapp",
  "website",
  "in_person",
  "other",
];

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

export const ALLOWED_ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly Exclude<OrderStatus, "pending" | "cancelled">[]
> = {
  pending: ["confirmed", "processing"],
  confirmed: ["processing", "shipped"],
  processing: ["shipped", "delivered"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
];

export function canTransitionOrderStatus(
  current: OrderStatus,
  next: OrderStatus
): boolean {
  return (ALLOWED_ORDER_STATUS_TRANSITIONS[current] as readonly string[]).includes(
    next
  );
}

export function canCancelOrderStatus(current: OrderStatus): boolean {
  return CANCELLABLE_ORDER_STATUSES.includes(current);
}

export const orderItemInputSchema = z.object({
  productId: z.string().uuid("Please select a valid product."),
  quantity: z
    .number({ message: "Quantity must be a whole number." })
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(100000, "Quantity exceeds limit."),
});

const optionalMoney = z
  .number({ message: "Amount must be a valid number." })
  .min(0, "Amount cannot be negative.")
  .max(999999999.99, "Amount exceeds maximum allowed value.");

export const createOrderSchema = z.object({
  customerId: z
    .string()
    .trim()
    .uuid("Please select a valid customer.")
    .optional()
    .or(z.literal("")),
  channel: z.enum(["instagram", "whatsapp", "website", "in_person", "other"]),
  items: z
    .array(orderItemInputSchema)
    .min(1, "Add at least one product to the order."),
  discountAmount: optionalMoney,
  taxAmount: optionalMoney,
  shippingFee: optionalMoney,
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be 1000 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export function mergeOrderItems(
  items: Array<{ productId: string; quantity: number }>
): Array<{ productId: string; quantity: number }> {
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(
      item.productId,
      (merged.get(item.productId) ?? 0) + item.quantity
    );
  }
  return Array.from(merged.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export function calculateOrderTotals(params: {
  items: Array<{ unitPrice: number; quantity: number }>;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
}) {
  const subtotal =
    Math.round(
      params.items.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      ) * 100
    ) / 100;

  const total = Math.max(
    0,
    Math.round(
      (subtotal -
        params.discountAmount +
        params.taxAmount +
        params.shippingFee) *
        100
    ) / 100
  );

  return { subtotal, total };
}

export const updateOrderStatusSchema = z.object({
  orderId: z.string().uuid("Invalid order identifier."),
  nextStatus: z.enum(["confirmed", "processing", "shipped", "delivered"]),
});

export const cancelOrderSchema = z.object({
  orderId: z.string().uuid("Invalid order identifier."),
  reason: z
    .string()
    .trim()
    .max(300, "Cancellation reason must be 300 characters or fewer.")
    .optional()
    .or(z.literal("")),
});
