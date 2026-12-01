import { z } from "zod";

export const ALLOWED_PRODUCT_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (matches sellory-assets bucket)

const optionalUuid = z
  .string()
  .trim()
  .uuid("Please select a valid category.")
  .optional()
  .or(z.literal(""));

function parseOptionalMoney(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : NaN;
}

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Product name is required.")
    .max(120, "Product name must be 120 characters or fewer."),
  sku: z
    .string()
    .trim()
    .max(64, "SKU must be 64 characters or fewer.")
    .regex(
      /^[A-Za-z0-9._-]*$/,
      "SKU can only contain letters, numbers, dots, underscores, and hyphens."
    )
    .optional()
    .or(z.literal("")),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .or(z.literal("")),
  categoryId: optionalUuid,
  price: z
    .number({ message: "Selling price must be a valid number." })
    .min(0, "Selling price cannot be negative.")
    .max(999999999.99, "Selling price exceeds maximum allowed value."),
  costPrice: z
    .number({ message: "Cost price must be a valid number." })
    .min(0, "Cost price cannot be negative.")
    .max(999999999.99, "Cost price exceeds maximum allowed value.")
    .optional(),
  isActive: z.boolean(),
});

export function parseProductFormData(formData: FormData) {
  const rawPrice = formData.get("price");
  const priceNumber =
    typeof rawPrice === "string" && rawPrice.trim() !== ""
      ? Number(rawPrice.trim())
      : NaN;

  return productFormSchema.safeParse({
    name: formData.get("name"),
    sku: formData.get("sku") ?? "",
    description: formData.get("description") ?? "",
    categoryId: formData.get("categoryId") ?? "",
    price: Number.isFinite(priceNumber)
      ? Math.round(priceNumber * 100) / 100
      : NaN,
    costPrice: (() => {
      const parsed = parseOptionalMoney(formData.get("costPrice"));
      if (parsed === undefined) return undefined;
      return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : NaN;
    })(),
    isActive: formData.get("isActive") === "true",
  });
}

export function validateProductImageFile(
  file: File | null | undefined
): { ok: true; file: File | null } | { ok: false; error: string } {
  if (!file || file.size === 0) {
    return { ok: true, file: null };
  }

  if (
    !ALLOWED_PRODUCT_IMAGE_TYPES.includes(
      file.type as (typeof ALLOWED_PRODUCT_IMAGE_TYPES)[number]
    )
  ) {
    return {
      ok: false,
      error: "Image must be a JPEG, PNG, WebP, or GIF file.",
    };
  }

  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return {
      ok: false,
      error: "Image file size must be 5 MB or smaller.",
    };
  }

  return { ok: true, file };
}

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required.")
    .max(80, "Category name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be 300 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export const deleteCategorySchema = z.object({
  categoryId: z.string().uuid("Invalid category identifier."),
  reassignToCategoryId: optionalUuid,
});
