import { z } from "zod";
import type { PaymentMethod, PaymentStatus } from "@/types/database";

export const PAYMENTS_PAGE_SIZE = 10;

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  "cash",
  "bank_transfer",
  "card",
  "mobile_wallet",
  "payment_link",
  "other",
];

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "pending",
  "completed",
  "failed",
  "refunded",
];

export const INITIAL_PAYMENT_STATUSES = [
  "completed",
  "pending",
  "failed",
] as const;

export const recordPaymentSchema = z.object({
  orderId: z.string().uuid("Please select a valid order."),
  invoiceId: z
    .string()
    .trim()
    .uuid("Invalid invoice identifier.")
    .optional()
    .or(z.literal("")),
  amount: z
    .number({ message: "Payment amount must be a valid number." })
    .positive("Payment amount must be greater than zero.")
    .max(999999999.99, "Payment amount exceeds maximum allowed value."),
  method: z.enum([
    "cash",
    "bank_transfer",
    "card",
    "mobile_wallet",
    "payment_link",
    "other",
  ]),
  status: z.enum(["completed", "pending", "failed"]),
  reference: z
    .string()
    .trim()
    .max(120, "Reference must be 120 characters or fewer.")
    .optional()
    .or(z.literal("")),
  paidAt: z
    .string()
    .trim()
    .optional()
    .or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be 500 characters or fewer.")
    .optional()
    .or(z.literal("")),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, "Invalid submission key.")
    .max(120, "Invalid submission key.")
    .optional()
    .or(z.literal("")),
});

export const updatePaymentStatusSchema = z.object({
  paymentId: z.string().uuid("Invalid payment identifier."),
  nextStatus: z.enum(["completed", "failed", "refunded"]),
  notes: z
    .string()
    .trim()
    .max(300, "Note must be 300 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

/**
 * Translates known Phase 9 RPC business rule exceptions into clear, safe user feedback
 * without leaking internal PostgreSQL identifiers or stack traces.
 */
export function mapFinancialRpcError(
  errorMessage: string | null | undefined,
  fallback: string
): string {
  const raw = (errorMessage ?? "").trim();
  const lower = raw.toLowerCase();

  if (!raw) return fallback;
  if (lower.includes("access denied")) {
    return "You do not have permission to perform this action in the active business.";
  }
  if (lower.includes("only business owners and admins")) {
    return raw;
  }
  if (lower.includes("exceeds remaining payable balance")) {
    return raw;
  }
  if (lower.includes("idempotency key")) {
    return "This payment submission conflicts with an earlier request. Refresh to inspect the latest payment status.";
  }
  if (lower.includes("due date")) {
    return "Due date cannot be earlier than the issue date.";
  }
  if (lower.includes("active invoice already exists")) {
    return "An active invoice already exists for this order.";
  }
  if (lower.includes("draft invoice")) {
    return raw;
  }
  if (lower.includes("void invoice") || lower.includes("already void")) {
    return raw;
  }
  if (lower.includes("cancelled order")) {
    return raw;
  }
  if (lower.includes("pending or completed payments")) {
    return raw;
  }
  if (lower.includes("recorded completed payments")) {
    return raw;
  }
  if (lower.includes("cannot transition payment")) {
    return raw;
  }
  if (lower.includes("already in")) {
    return raw;
  }
  if (lower.includes("greater than zero")) {
    return "Payment amount must be greater than zero.";
  }

  return fallback;
}
