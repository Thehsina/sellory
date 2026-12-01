"use server";

import { revalidatePath } from "next/cache";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  computeAdjustmentDelta,
  parseAdjustInventoryFormData,
  updateThresholdSchema,
} from "@/features/inventory/schemas";
import { requireBusinessContext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export interface InventoryActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function adjustInventoryAction(
  _prevState: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  const { business } = await requireBusinessContext();

  const parsed = parseAdjustInventoryFormData(formData);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: product, error: fetchError } = await supabase
    .from("products")
    .select("id, name, stock_quantity")
    .eq("id", parsed.data.productId)
    .eq("business_id", business.id)
    .maybeSingle();

  if (fetchError || !product) {
    return {
      status: "error",
      message: "Product not found in your active business.",
    };
  }

  // Prevent stale overwrites if stock changed while the user was submitting an exact correction.
  if (
    parsed.data.mode === "set" &&
    parsed.data.expectedStock !== undefined &&
    product.stock_quantity !== parsed.data.expectedStock
  ) {
    return {
      status: "error",
      message: `Stock changed while editing (now ${product.stock_quantity} unit(s)). Please reopen and verify before correcting.`,
    };
  }

  const deltaResult = computeAdjustmentDelta({
    mode: parsed.data.mode,
    quantity: parsed.data.quantity,
    currentStock: product.stock_quantity,
  });

  if (!deltaResult.ok) {
    return {
      status: "error",
      message: deltaResult.error,
      fieldErrors: { quantity: deltaResult.error },
    };
  }

  const movementType =
    deltaResult.movementTypeOverride ?? parsed.data.movementType;

  const { data: movement, error: rpcError } = await supabase.rpc(
    "adjust_inventory_stock",
    {
      p_business_id: business.id,
      p_product_id: product.id,
      p_quantity_change: deltaResult.delta,
      p_movement_type: movementType,
      p_notes: parsed.data.notes || null,
    }
  );

  if (rpcError || !movement) {
    const isInsufficient = rpcError?.message
      ?.toLowerCase()
      .includes("insufficient stock");

    return {
      status: "error",
      message: isInsufficient
        ? "Insufficient stock available for this reduction."
        : "Unable to update stock right now. Please try again.",
    };
  }

  revalidatePath("/inventory");
  revalidatePath("/inventory/movements");
  revalidatePath("/products");
  revalidatePath(`/products/${product.id}`);

  return {
    status: "success",
    message: `Updated ${product.name} stock to ${movement.stock_after} unit(s).`,
  };
}

export async function updateLowStockThresholdAction(
  _prevState: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  const { business } = await requireBusinessContext();

  const rawThreshold = formData.get("lowStockThreshold");
  const thresholdNum =
    typeof rawThreshold === "string" && rawThreshold.trim() !== ""
      ? Number(rawThreshold.trim())
      : NaN;

  const parsed = updateThresholdSchema.safeParse({
    productId: formData.get("productId"),
    lowStockThreshold: thresholdNum,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please enter a valid non-negative threshold.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("products")
    .update({ low_stock_threshold: parsed.data.lowStockThreshold })
    .eq("id", parsed.data.productId)
    .eq("business_id", business.id)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return {
      status: "error",
      message: "Unable to update low-stock threshold.",
    };
  }

  revalidatePath("/inventory");
  revalidatePath(`/products/${parsed.data.productId}`);

  return {
    status: "success",
    message: `Low-stock threshold updated to ${parsed.data.lowStockThreshold}.`,
  };
}
