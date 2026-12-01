"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import { parseCustomerFormData } from "@/features/customers/schemas";
import type { OrderFormCustomerOption } from "@/features/orders/queries";
import {
  cancelOrderSchema,
  createOrderSchema,
  mergeOrderItems,
  updateOrderStatusSchema,
} from "@/features/orders/schemas";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/types/database";

export interface OrderActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export interface QuickCustomerActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  customer?: OrderFormCustomerOption;
}

function parseMoneyInput(value: FormDataEntryValue | null, fallback = 0) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  const num = Number(trimmed);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : NaN;
}

export async function createOrderAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  const { business } = await requireBusinessContext();

  let rawItems: unknown = [];
  const itemsJson = formData.get("itemsJson");
  if (typeof itemsJson === "string" && itemsJson.trim()) {
    try {
      rawItems = JSON.parse(itemsJson);
    } catch {
      return {
        status: "error",
        message: "Invalid order items payload.",
      };
    }
  }

  const parsed = createOrderSchema.safeParse({
    customerId: formData.get("customerId") ?? "",
    channel: formData.get("channel") ?? "instagram",
    items: rawItems,
    discountAmount: parseMoneyInput(formData.get("discountAmount"), 0),
    taxAmount: parseMoneyInput(formData.get("taxAmount"), 0),
    shippingFee: parseMoneyInput(formData.get("shippingFee"), 0),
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

  const mergedItems = mergeOrderItems(parsed.data.items);
  const supabase = await createClient();

  const { data: created, error } = await supabase.rpc(
    "create_order_with_items",
    {
      p_business_id: business.id,
      p_customer_id: parsed.data.customerId || null,
      p_channel: parsed.data.channel,
      p_items: mergedItems.map((item) => ({
        product_id: item.productId,
        quantity: item.quantity,
      })),
      p_discount_amount: parsed.data.discountAmount,
      p_tax_amount: parsed.data.taxAmount,
      p_shipping_fee: parsed.data.shippingFee,
      p_notes: parsed.data.notes || null,
    }
  );

  if (error || !created) {
    const msg = error?.message ?? "";
    if (msg.toLowerCase().includes("insufficient stock")) {
      return { status: "error", message: msg };
    }
    if (msg.toLowerCase().includes("inactive")) {
      return { status: "error", message: msg };
    }
    if (msg.toLowerCase().includes("customer does not belong")) {
      return {
        status: "error",
        message: "Selected customer does not belong to your active business.",
      };
    }
    if (msg.toLowerCase().includes("product")) {
      return {
        status: "error",
        message: "One or more selected products are unavailable.",
      };
    }

    return {
      status: "error",
      message: "Unable to create order right now. Please try again.",
    };
  }

  revalidatePath("/orders");
  revalidatePath("/inventory");
  revalidatePath("/inventory/movements");
  revalidatePath("/products");
  revalidatePath("/customers");
  redirect(`/orders/${created.id}`);
}

export async function updateOrderStatusAction(
  orderId: string,
  nextStatus: Exclude<OrderStatus, "pending" | "cancelled">
): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin", "staff"])) {
    return {
      ok: false,
      error: "You do not have permission to update order status.",
    };
  }

  const parsed = updateOrderStatusSchema.safeParse({ orderId, nextStatus });
  if (!parsed.success) {
    return { ok: false, error: "Invalid order status transition request." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_order_status", {
    p_business_id: business.id,
    p_order_id: parsed.data.orderId,
    p_next_status: parsed.data.nextStatus,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to update order status.",
    };
  }

  revalidatePath("/orders");
  revalidatePath(`/orders/${parsed.data.orderId}`);
  revalidatePath("/customers");
  return { ok: true };
}

export async function cancelOrderAction(
  orderId: string,
  reason?: string
): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin"])) {
    return {
      ok: false,
      error: "Only business owners and admins can cancel orders.",
    };
  }

  const parsed = cancelOrderSchema.safeParse({
    orderId,
    reason: reason ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Invalid cancellation request.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order_with_restock", {
    p_business_id: business.id,
    p_order_id: parsed.data.orderId,
    p_reason: parsed.data.reason || null,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to cancel order right now.",
    };
  }

  revalidatePath("/orders");
  revalidatePath(`/orders/${parsed.data.orderId}`);
  revalidatePath("/inventory");
  revalidatePath("/inventory/movements");
  revalidatePath("/products");
  revalidatePath("/customers");

  return { ok: true };
}

export async function quickCreateCustomerAction(
  _prevState: QuickCustomerActionState,
  formData: FormData
): Promise<QuickCustomerActionState> {
  const { business } = await requireBusinessContext();

  const parsed = parseCustomerFormData(formData);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const email = parsed.data.email?.toLowerCase() || "";
  const phone = parsed.data.phone || "";

  if (email) {
    const { data: dupEmail } = await supabase
      .from("customers")
      .select("id")
      .eq("business_id", business.id)
      .ilike("email", email)
      .limit(1)
      .maybeSingle();

    if (dupEmail) {
      return {
        status: "error",
        message: "A customer with this email already exists.",
        fieldErrors: { email: "Duplicate email in this business." },
      };
    }
  }

  if (phone) {
    const { data: dupPhone } = await supabase
      .from("customers")
      .select("id")
      .eq("business_id", business.id)
      .eq("phone", phone)
      .limit(1)
      .maybeSingle();

    if (dupPhone) {
      return {
        status: "error",
        message: "A customer with this phone number already exists.",
        fieldErrors: { phone: "Duplicate phone in this business." },
      };
    }
  }

  const { data: created, error } = await supabase
    .from("customers")
    .insert({
      business_id: business.id,
      name: parsed.data.name,
      email: email || null,
      phone: phone || null,
      whatsapp_number: parsed.data.whatsappNumber || null,
      instagram_handle: parsed.data.instagramHandle || null,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
    })
    .select("id, name, phone, instagram_handle")
    .single();

  if (error || !created) {
    return {
      status: "error",
      message: "Unable to create customer right now.",
    };
  }

  revalidatePath("/customers");

  return {
    status: "success",
    customer: {
      id: created.id,
      name: created.name,
      phone: created.phone,
      instagramHandle: created.instagram_handle,
    },
  };
}
