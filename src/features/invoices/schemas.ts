import { z } from "zod";
import type { InvoiceStatus } from "@/types/database";

export const INVOICES_PAGE_SIZE = 10;

export const INVOICE_STATUSES: readonly InvoiceStatus[] = [
  "draft",
  "issued",
  "partially_paid",
  "paid",
  "overdue",
  "void",
];

/**
 * Returns today's calendar date in YYYY-MM-DD (UTC) for consistent overdue comparison
 * without requiring a background database scheduler.
 */
export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Derives effective display status so issued or partially paid invoices past due_date
 * surface as "overdue" consistently across tables, details, and KPI summaries.
 */
export function getEffectiveInvoiceStatus(
  status: InvoiceStatus,
  dueDate: string | null,
  todayIso = getTodayIsoDate()
): InvoiceStatus {
  if (
    (status === "issued" || status === "partially_paid") &&
    dueDate !== null &&
    dueDate < todayIso
  ) {
    return "overdue";
  }
  return status;
}

export function calculateInvoiceBalance(params: {
  totalAmount: number;
  amountPaid: number;
  pendingAmount?: number;
}) {
  const balanceDue = Math.max(
    0,
    Math.round((params.totalAmount - params.amountPaid) * 100) / 100
  );
  const pendingReserved = Math.max(
    0,
    Math.round((params.pendingAmount ?? 0) * 100) / 100
  );
  const remainingCollectible = Math.max(
    0,
    Math.round(
      (params.totalAmount - params.amountPaid - pendingReserved) * 100
    ) / 100
  );

  return { balanceDue, pendingReserved, remainingCollectible };
}

const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format.");

export const createInvoiceSchema = z
  .object({
    orderId: z.string().uuid("Please select a valid order."),
    issueDate: dateStringSchema,
    dueDate: dateStringSchema.optional().or(z.literal("")),
    issueImmediately: z.boolean(),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes must be 1000 characters or fewer.")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => !data.dueDate || data.dueDate >= data.issueDate,
    {
      path: ["dueDate"],
      message: "Due date cannot be earlier than the issue date.",
    }
  );

export const issueInvoiceSchema = z.object({
  invoiceId: z.string().uuid("Invalid invoice identifier."),
});

export const voidInvoiceSchema = z.object({
  invoiceId: z.string().uuid("Invalid invoice identifier."),
  reason: z
    .string()
    .trim()
    .max(300, "Void reason must be 300 characters or fewer.")
    .optional()
    .or(z.literal("")),
});
