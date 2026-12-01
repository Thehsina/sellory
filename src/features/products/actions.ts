"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  categorySchema,
  deleteCategorySchema,
  parseProductFormData,
  validateProductImageFile,
} from "@/features/products/schemas";
import {
  removeProductImageByPath,
  removeProductImageByUrl,
  uploadProductImage,
} from "@/features/products/storage";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export interface ProductActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

async function verifyCategoryOwnership(
  businessId: string,
  categoryId: string | undefined
): Promise<boolean> {
  if (!categoryId) return true;
  const supabase = await createClient();
  const { data } = await supabase
    .from("product_categories")
    .select("id")
    .eq("id", categoryId)
    .eq("business_id", businessId)
    .maybeSingle();

  return Boolean(data);
}

export async function createProductAction(
  _prevState: ProductActionState,
  formData: FormData
): Promise<ProductActionState> {
  const { business } = await requireBusinessContext();

  const parsed = parseProductFormData(formData);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const imageEntry = formData.get("image");
  const imageCheck = validateProductImageFile(
    imageEntry instanceof File ? imageEntry : null
  );
  if (!imageCheck.ok) {
    return {
      status: "error",
      message: imageCheck.error,
      fieldErrors: { image: imageCheck.error },
    };
  }

  const categoryId = parsed.data.categoryId || null;
  if (categoryId && !(await verifyCategoryOwnership(business.id, categoryId))) {
    return {
      status: "error",
      message: "Selected category does not belong to this business.",
      fieldErrors: { categoryId: "Invalid category selection." },
    };
  }

  const supabase = await createClient();
  let uploadedImage: { path: string; publicUrl: string } | null = null;

  if (imageCheck.file) {
    try {
      uploadedImage = await uploadProductImage(
        supabase,
        business.id,
        imageCheck.file
      );
    } catch {
      return {
        status: "error",
        message: "Unable to upload product image. Please try another file.",
        fieldErrors: { image: "Image upload failed." },
      };
    }
  }

  const { data: created, error } = await supabase
    .from("products")
    .insert({
      business_id: business.id,
      category_id: categoryId,
      name: parsed.data.name,
      sku: parsed.data.sku || null,
      description: parsed.data.description || null,
      price: parsed.data.price,
      cost_price: parsed.data.costPrice ?? null,
      image_url: uploadedImage?.publicUrl ?? null,
      is_active: parsed.data.isActive,
    })
    .select("id")
    .single();

  if (error || !created) {
    if (uploadedImage) {
      await removeProductImageByPath(supabase, uploadedImage.path);
    }

    if (error?.code === "23505") {
      return {
        status: "error",
        message: "A product with this SKU already exists in your business.",
        fieldErrors: { sku: "This SKU is already in use." },
      };
    }

    return {
      status: "error",
      message: "Unable to create product right now. Please try again.",
    };
  }

  revalidatePath("/products");
  redirect(`/products/${created.id}`);
}

export async function updateProductAction(
  productId: string,
  _prevState: ProductActionState,
  formData: FormData
): Promise<ProductActionState> {
  const { business, role } = await requireBusinessContext();

  if (!z.string().uuid().safeParse(productId).success) {
    return { status: "error", message: "Invalid product identifier." };
  }

  const parsed = parseProductFormData(formData);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const imageEntry = formData.get("image");
  const imageCheck = validateProductImageFile(
    imageEntry instanceof File ? imageEntry : null
  );
  if (!imageCheck.ok) {
    return {
      status: "error",
      message: imageCheck.error,
      fieldErrors: { image: imageCheck.error },
    };
  }

  const categoryId = parsed.data.categoryId || null;
  if (categoryId && !(await verifyCategoryOwnership(business.id, categoryId))) {
    return {
      status: "error",
      message: "Selected category does not belong to this business.",
      fieldErrors: { categoryId: "Invalid category selection." },
    };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("products")
    .select("id, image_url")
    .eq("id", productId)
    .eq("business_id", business.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return {
      status: "error",
      message: "Product not found in your active business.",
    };
  }

  const removeExisting = formData.get("removeImage") === "true";
  let uploadedImage: { path: string; publicUrl: string } | null = null;

  if (imageCheck.file) {
    try {
      uploadedImage = await uploadProductImage(
        supabase,
        business.id,
        imageCheck.file
      );
    } catch {
      return {
        status: "error",
        message: "Unable to upload product image. Please try another file.",
        fieldErrors: { image: "Image upload failed." },
      };
    }
  }

  const nextImageUrl = uploadedImage
    ? uploadedImage.publicUrl
    : removeExisting
      ? null
      : existing.image_url;

  const { error: updateError } = await supabase
    .from("products")
    .update({
      category_id: categoryId,
      name: parsed.data.name,
      sku: parsed.data.sku || null,
      description: parsed.data.description || null,
      price: parsed.data.price,
      cost_price: parsed.data.costPrice ?? null,
      image_url: nextImageUrl,
      is_active: parsed.data.isActive,
    })
    .eq("id", productId)
    .eq("business_id", business.id);

  if (updateError) {
    if (uploadedImage) {
      await removeProductImageByPath(supabase, uploadedImage.path);
    }

    if (updateError.code === "23505") {
      return {
        status: "error",
        message: "A product with this SKU already exists in your business.",
        fieldErrors: { sku: "This SKU is already in use." },
      };
    }

    return {
      status: "error",
      message: "Unable to update product right now. Please try again.",
    };
  }

  // Clean up replaced or removed image when user has storage delete permissions.
  const shouldRemoveOldImage =
    Boolean(existing.image_url) && (Boolean(uploadedImage) || removeExisting);
  if (
    shouldRemoveOldImage &&
    hasRequiredRole(role, ["owner", "admin"])
  ) {
    await removeProductImageByUrl(supabase, business.id, existing.image_url);
  }

  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  redirect(`/products/${productId}`);
}

export async function deleteProductAction(
  productId: string,
  redirectAfter = false
): Promise<{ ok: boolean; error?: string; canDeactivate?: boolean }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin"])) {
    return {
      ok: false,
      error: "Only business owners and admins can delete products.",
    };
  }

  if (!z.string().uuid().safeParse(productId).success) {
    return { ok: false, error: "Invalid product identifier." };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("products")
    .select("id, image_url")
    .eq("id", productId)
    .eq("business_id", business.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Product not found in this business." };
  }

  const { error: deleteError } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .eq("business_id", business.id);

  if (deleteError) {
    if (deleteError.code === "P0001" || deleteError.code === "23503") {
      return {
        ok: false,
        canDeactivate: true,
        error:
          deleteError.code === "P0001" && deleteError.message
            ? deleteError.message
            : "This product cannot be deleted because it has order history, inventory movements, or stock on hand. Deactivate it instead.",
      };
    }

    return {
      ok: false,
      error: "Unable to delete this product right now.",
    };
  }

  if (existing.image_url) {
    await removeProductImageByUrl(supabase, business.id, existing.image_url);
  }

  revalidatePath("/products");
  revalidatePath("/inventory");
  revalidatePath("/orders/new");

  if (redirectAfter) {
    redirect("/products");
  }

  return { ok: true };
}

export async function deactivateProductAction(
  productId: string
): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin"])) {
    return {
      ok: false,
      error: "Only business owners and admins can deactivate products.",
    };
  }

  if (!z.string().uuid().safeParse(productId).success) {
    return { ok: false, error: "Invalid product identifier." };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("products")
    .update({ is_active: false })
    .eq("id", productId)
    .eq("business_id", business.id)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return {
      ok: false,
      error: "Unable to deactivate this product right now.",
    };
  }

  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  revalidatePath("/inventory");
  revalidatePath("/orders/new");

  return { ok: true };
}

export async function createCategoryAction(
  _prevState: ProductActionState,
  formData: FormData
): Promise<ProductActionState> {
  const { business } = await requireBusinessContext();

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("product_categories").insert({
    business_id: business.id,
    name: parsed.data.name,
    description: parsed.data.description || null,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        status: "error",
        message: "A category with this name already exists.",
        fieldErrors: { name: "Category name must be unique." },
      };
    }

    return {
      status: "error",
      message: "Unable to create category right now.",
    };
  }

  revalidatePath("/products");
  revalidatePath("/products/categories");

  return {
    status: "success",
    message: `Category "${parsed.data.name}" created.`,
  };
}

export async function updateCategoryAction(
  categoryId: string,
  _prevState: ProductActionState,
  formData: FormData
): Promise<ProductActionState> {
  const { business } = await requireBusinessContext();

  if (!z.string().uuid().safeParse(categoryId).success) {
    return { status: "error", message: "Invalid category identifier." };
  }

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("product_categories")
    .update({
      name: parsed.data.name,
      description: parsed.data.description || null,
    })
    .eq("id", categoryId)
    .eq("business_id", business.id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        status: "error",
        message: "A category with this name already exists.",
        fieldErrors: { name: "Category name must be unique." },
      };
    }
    return { status: "error", message: "Unable to update category." };
  }

  if (!updated) {
    return { status: "error", message: "Category not found in this business." };
  }

  revalidatePath("/products");
  revalidatePath("/products/categories");

  return {
    status: "success",
    message: `Category "${parsed.data.name}" updated.`,
  };
}

export async function deleteCategoryAction(input: {
  categoryId: string;
  reassignMode?: "move" | "uncategorized";
  reassignToCategoryId?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin"])) {
    return {
      ok: false,
      error: "Only business owners and admins can delete categories.",
    };
  }

  const parsed = deleteCategorySchema.safeParse({
    categoryId: input.categoryId,
    reassignToCategoryId: input.reassignToCategoryId ?? "",
  });

  if (!parsed.success) {
    return { ok: false, error: "Invalid category deletion request." };
  }

  const supabase = await createClient();

  const { data: existingCat } = await supabase
    .from("product_categories")
    .select("id")
    .eq("id", parsed.data.categoryId)
    .eq("business_id", business.id)
    .maybeSingle();

  if (!existingCat) {
    return { ok: false, error: "Category not found in this business." };
  }

  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("category_id", parsed.data.categoryId);

  const assignedCount = count ?? 0;

  if (assignedCount > 0) {
    if (!input.reassignMode) {
      return {
        ok: false,
        error: `${assignedCount} product(s) are assigned to this category. Choose how to reassign them before deleting.`,
      };
    }

    if (input.reassignMode === "move") {
      const targetId = parsed.data.reassignToCategoryId;
      if (!targetId || targetId === parsed.data.categoryId) {
        return {
          ok: false,
          error: "Please select a different destination category.",
        };
      }

      if (!(await verifyCategoryOwnership(business.id, targetId))) {
        return {
          ok: false,
          error: "Destination category does not belong to this business.",
        };
      }

      const { error: reassignError } = await supabase
        .from("products")
        .update({ category_id: targetId })
        .eq("business_id", business.id)
        .eq("category_id", parsed.data.categoryId);

      if (reassignError) {
        return {
          ok: false,
          error: "Unable to reassign products before deleting category.",
        };
      }
    } else {
      const { error: unassignError } = await supabase
        .from("products")
        .update({ category_id: null })
        .eq("business_id", business.id)
        .eq("category_id", parsed.data.categoryId);

      if (unassignError) {
        return {
          ok: false,
          error: "Unable to unassign products before deleting category.",
        };
      }
    }
  }

  const { error: deleteError } = await supabase
    .from("product_categories")
    .delete()
    .eq("id", parsed.data.categoryId)
    .eq("business_id", business.id);

  if (deleteError) {
    return { ok: false, error: "Unable to delete category right now." };
  }

  revalidatePath("/products");
  revalidatePath("/products/categories");
  return { ok: true };
}
