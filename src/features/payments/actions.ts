"use server";

import { revalidatePath } from "next/cache";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  mapFinancialRpcError,
  recordPaymentSchema,
  updatePaymentStatusSchema,
} from "@/features/payments/schemas";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export interface PaymentActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  paymentId?: string;
}

function parsePositiveAmount(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return NaN;
  const trimmed = value.trim();
  if (!trimmed) return NaN;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : NaN;
}

function revalidateBillingPaths(orderId?: string | null, invoiceId?: string | null) {
  revalidatePath("/payments");
  revalidatePath("/invoices");
  revalidatePath("/orders");
  revalidatePath("/customers");
  revalidatePath("/analytics");
  revalidatePath("/dashboard");
  if (orderId) revalidatePath(`/orders/${orderId}`);
  if (invoiceId) revalidatePath(`/invoices/${invoiceId}`);
}

async function confirmOrderIfFullyPaid(
  supabase: Awaited<ReturnType<typeof createClient>>,
  businessId: string,
  orderId: string
) {
  const { data: order } = await supabase
    .from("orders")
    .select("status, payment_status")
    .eq("id", orderId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (order?.status === "pending" && order.payment_status === "paid") {
    await supabase.rpc("update_order_status", {
      p_business_id: businessId,
      p_order_id: orderId,
      p_next_status: "confirmed",
    });
  }
}

export async function recordPaymentAction(
  _prevState: PaymentActionState,
  formData: FormData
): Promise<PaymentActionState> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin", "staff"])) {
    return {
      status: "error",
      message: "You do not have permission to record payments.",
    };
  }

  const paidAtRaw = formData.get("paidAt");
  let paidAtIso: string | null = null;
  if (typeof paidAtRaw === "string" && paidAtRaw.trim()) {
    const parsedDate = new Date(paidAtRaw.trim());
    if (Number.isNaN(parsedDate.getTime())) {
      return {
        status: "error",
        message: "Please enter a valid payment date.",
        fieldErrors: { paidAt: "Invalid payment date." },
      };
    }
    paidAtIso = parsedDate.toISOString();
  }

  const parsed = recordPaymentSchema.safeParse({
    orderId: formData.get("orderId") ?? "",
    invoiceId: formData.get("invoiceId") ?? "",
    amount: parsePositiveAmount(formData.get("amount")),
    method: formData.get("method") ?? "cash",
    status: formData.get("status") ?? "completed",
    reference: formData.get("reference") ?? "",
    paidAt: paidAtIso ?? "",
    notes: formData.get("notes") ?? "",
    idempotencyKey: formData.get("idempotencyKey") ?? "",
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      status: "error",
      message: firstIssue?.message || "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: recorded, error } = await supabase.rpc(
    "record_payment_transaction",
    {
      p_business_id: business.id,
      p_order_id: parsed.data.orderId,
      p_amount: parsed.data.amount,
      p_method: parsed.data.method,
      p_status: parsed.data.status,
      p_reference: parsed.data.reference || null,
      p_paid_at: paidAtIso,
      p_notes: parsed.data.notes || null,
      p_invoice_id: parsed.data.invoiceId || null,
      p_idempotency_key: parsed.data.idempotencyKey || null,
    }
  );

  if (error || !recorded) {
    return {
      status: "error",
      message: mapFinancialRpcError(
        error?.message,
        "Unable to record payment right now. Please try again."
      ),
    };
  }

  if (parsed.data.status === "completed") {
    await confirmOrderIfFullyPaid(supabase, business.id, recorded.order_id);
  }

  revalidateBillingPaths(recorded.order_id, recorded.invoice_id);

  return {
    status: "success",
    message:
      parsed.data.status === "pending"
        ? "Pending payment recorded and balance reserved."
        : parsed.data.status === "failed"
          ? "Failed payment attempt logged."
          : "Payment recorded successfully.",
    paymentId: recorded.id,
  };
}

export async function updatePaymentStatusAction(
  paymentId: string,
  nextStatus: "completed" | "failed" | "refunded",
  notes?: string
): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  const parsed = updatePaymentStatusSchema.safeParse({
    paymentId,
    nextStatus,
    notes: notes ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment update request.",
    };
  }

  if (parsed.data.nextStatus === "refunded") {
    if (!hasRequiredRole(role, ["owner", "admin"])) {
      return {
        ok: false,
        error: "Only business owners and admins can refund completed payments.",
      };
    }
  } else if (!hasRequiredRole(role, ["owner", "admin", "staff"])) {
    return {
      ok: false,
      error: "You do not have permission to update pending payments.",
    };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase.rpc("update_payment_status", {
    p_business_id: business.id,
    p_payment_id: parsed.data.paymentId,
    p_next_status: parsed.data.nextStatus,
    p_notes: parsed.data.notes || null,
  });

  if (error || !updated) {
    return {
      ok: false,
      error: mapFinancialRpcError(
        error?.message,
        "Unable to update payment status right now."
      ),
    };
  }

  if (parsed.data.nextStatus === "completed") {
    await confirmOrderIfFullyPaid(supabase, business.id, updated.order_id);
  }

  revalidateBillingPaths(updated.order_id, updated.invoice_id);
  return { ok: true };
}
