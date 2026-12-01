import { z } from "zod";

export const INVENTORY_PAGE_SIZE = 10;
export const MOVEMENTS_PAGE_SIZE = 15;

export const MANUAL_MOVEMENT_TYPES = [
  "restock",
  "initial",
  "adjustment",
  "return",
] as const;

export const ADJUSTMENT_MODES = ["add", "remove", "set"] as const;
export type AdjustmentMode = (typeof ADJUSTMENT_MODES)[number];

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export function getStockStatus(
  stockQuantity: number,
  lowStockThreshold: number
): StockStatus {
  if (stockQuantity <= 0) {
    return "out_of_stock";
  }
  if (stockQuantity <= lowStockThreshold) {
    return "low_stock";
  }
  return "in_stock";
}

export const adjustInventorySchema = z
  .object({
    productId: z.string().uuid("Invalid product identifier."),
    mode: z.enum(ADJUSTMENT_MODES),
    quantity: z
      .number({ message: "Quantity must be a whole number." })
      .int("Quantity must be a whole number.")
      .max(1000000, "Quantity exceeds maximum allowed limit."),
    movementType: z.enum(MANUAL_MOVEMENT_TYPES),
    expectedStock: z.number().int().min(0).optional(),
    notes: z
      .string()
      .trim()
      .max(300, "Reason note must be 300 characters or fewer.")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "set") {
      if (data.quantity < 0) {
        ctx.addIssue({
          code: "custom",
          path: ["quantity"],
          message: "Corrected stock cannot be negative.",
        });
      }
    } else if (data.quantity < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Quantity must be at least 1.",
      });
    }
  });

export function parseAdjustInventoryFormData(formData: FormData) {
  const rawQuantity = formData.get("quantity");
  const quantityNum =
    typeof rawQuantity === "string" && rawQuantity.trim() !== ""
      ? Number(rawQuantity.trim())
      : NaN;

  const rawExpected = formData.get("expectedStock");
  const expectedNum =
    typeof rawExpected === "string" && rawExpected.trim() !== ""
      ? Number(rawExpected.trim())
      : undefined;

  return adjustInventorySchema.safeParse({
    productId: formData.get("productId"),
    mode: formData.get("mode"),
    quantity: quantityNum,
    movementType: formData.get("movementType"),
    expectedStock:
      expectedNum !== undefined && Number.isFinite(expectedNum)
        ? expectedNum
        : undefined,
    notes: formData.get("notes") ?? "",
  });
}

export function computeAdjustmentDelta(params: {
  mode: AdjustmentMode;
  quantity: number;
  currentStock: number;
}): { ok: true; delta: number; movementTypeOverride?: "adjustment" } | { ok: false; error: string } {
  const { mode, quantity, currentStock } = params;

  if (mode === "add") {
    return { ok: true, delta: quantity };
  }

  if (mode === "remove") {
    if (currentStock - quantity < 0) {
      return {
        ok: false,
        error: `Cannot remove ${quantity} unit(s); only ${currentStock} available in stock.`,
      };
    }
    return { ok: true, delta: -quantity };
  }

  // mode === "set"
  const delta = quantity - currentStock;
  if (delta === 0) {
    return {
      ok: false,
      error: `Stock is already ${currentStock} unit(s). Enter a different quantity to adjust.`,
    };
  }
  return { ok: true, delta, movementTypeOverride: "adjustment" };
}

export const updateThresholdSchema = z.object({
  productId: z.string().uuid("Invalid product identifier."),
  lowStockThreshold: z
    .number({ message: "Threshold must be a whole number." })
    .int("Threshold must be a whole number.")
    .min(0, "Threshold cannot be negative.")
    .max(100000, "Threshold exceeds maximum allowed limit."),
});
