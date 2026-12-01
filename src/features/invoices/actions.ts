"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  createInvoiceSchema,
  issueInvoiceSchema,
  voidInvoiceSchema,
} from "@/features/invoices/schemas";
import { mapFinancialRpcError } from "@/features/payments/schemas";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export interface InvoiceActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function createInvoiceAction(
  _prevState: InvoiceActionState,
  formData: FormData
): Promise<InvoiceActionState> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin", "staff"])) {
    return {
      status: "error",
      message: "You do not have permission to create invoices.",
    };
  }

  const parsed = createInvoiceSchema.safeParse({
    orderId: formData.get("orderId") ?? "",
    issueDate: formData.get("issueDate") ?? "",
    dueDate: formData.get("dueDate") ?? "",
    issueImmediately: formData.get("issueImmediately") === "true",
    notes: formData.get("notes") ?? "",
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
  const { data: created, error } = await supabase.rpc(
    "create_invoice_for_order",
    {
      p_business_id: business.id,
      p_order_id: parsed.data.orderId,
      p_issue_date: parsed.data.issueDate,
      p_due_date: parsed.data.dueDate || null,
      p_notes: parsed.data.notes || null,
      p_issue_immediately: parsed.data.issueImmediately,
    }
  );

  if (error || !created) {
    return {
      status: "error",
      message: mapFinancialRpcError(
        error?.message,
        "Unable to create invoice right now. Please try again."
      ),
    };
  }

  revalidatePath("/invoices");
  revalidatePath("/orders");
  revalidatePath(`/orders/${parsed.data.orderId}`);
  revalidatePath("/payments");
  revalidatePath("/customers");
  revalidatePath("/dashboard");
  redirect(`/invoices/${created.id}`);
}

export async function issueInvoiceAction(
  invoiceId: string
): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin", "staff"])) {
    return {
      ok: false,
      error: "You do not have permission to issue invoices.",
    };
  }

  const parsed = issueInvoiceSchema.safeParse({ invoiceId });
  if (!parsed.success) {
    return { ok: false, error: "Invalid invoice identifier." };
  }

  const supabase = await createClient();
  const { data: issued, error } = await supabase.rpc("issue_invoice", {
    p_business_id: business.id,
    p_invoice_id: parsed.data.invoiceId,
  });

  if (error || !issued) {
    return {
      ok: false,
      error: mapFinancialRpcError(
        error?.message,
        "Unable to issue this invoice right now."
      ),
    };
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${issued.id}`);
  revalidatePath(`/orders/${issued.order_id}`);
  revalidatePath("/orders");
  revalidatePath("/payments");
  revalidatePath("/customers");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function voidInvoiceAction(
  invoiceId: string,
  reason?: string
): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin"])) {
    return {
      ok: false,
      error: "Only business owners and admins can void invoices.",
    };
  }

  const parsed = voidInvoiceSchema.safeParse({
    invoiceId,
    reason: reason ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid void request.",
    };
  }

  const supabase = await createClient();
  const { data: voided, error } = await supabase.rpc("void_invoice", {
    p_business_id: business.id,
    p_invoice_id: parsed.data.invoiceId,
    p_reason: parsed.data.reason || null,
  });

  if (error || !voided) {
    return {
      ok: false,
      error: mapFinancialRpcError(
        error?.message,
        "Unable to void this invoice right now."
      ),
    };
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${voided.id}`);
  revalidatePath(`/orders/${voided.order_id}`);
  revalidatePath("/orders");
  revalidatePath("/payments");
  revalidatePath("/customers");
  revalidatePath("/dashboard");
  return { ok: true };
}
