"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  createBusinessSchema,
  switchBusinessSchema,
} from "@/features/businesses/schemas";
import { generateBusinessSlug } from "@/features/businesses/slug";
import { requireUser, setActiveBusinessCookie } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export interface BusinessActionState {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function createBusinessAction(
  _prevState: BusinessActionState,
  formData: FormData
): Promise<BusinessActionState> {
  await requireUser();

  const parsed = createBusinessSchema.safeParse({
    name: formData.get("name"),
    businessType: formData.get("businessType"),
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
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

  let createdBusinessId: string | null = null;
  let lastErrorCode: string | undefined;

  // Retry slug generation if a rare random-suffix collision occurs (SQLSTATE 23505).
  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = generateBusinessSlug(parsed.data.name);

    const { data, error } = await supabase.rpc("create_business_with_owner", {
      p_name: parsed.data.name,
      p_slug: slug,
      p_business_type: parsed.data.businessType,
      p_description: parsed.data.description || null,
      p_email: parsed.data.email || null,
      p_phone: parsed.data.phone || null,
    });

    if (!error && data) {
      createdBusinessId = data.id;
      break;
    }

    lastErrorCode = error?.code;
    if (error?.code !== "23505") {
      console.error("[createBusinessAction] create_business_with_owner failed:", {
        code: error?.code,
        message: error?.message,
      });
      break;
    }
  }

  if (!createdBusinessId) {
    return {
      status: "error",
      message:
        lastErrorCode === "23505"
          ? "A business with a conflicting identifier already exists. Please try again."
          : "Unable to create your business right now. Please try again.",
    };
  }

  await setActiveBusinessCookie(createdBusinessId);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function switchBusinessAction(businessId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  const user = await requireUser();

  const parsed = switchBusinessSchema.safeParse({ businessId });
  if (!parsed.success) {
    return { ok: false, error: "Invalid business selection." };
  }

  const supabase = await createClient();
  const { data: membership, error } = await supabase
    .from("business_members")
    .select("business_id")
    .eq("user_id", user.id)
    .eq("business_id", parsed.data.businessId)
    .eq("status", "active")
    .maybeSingle();

  if (error || !membership) {
    return {
      ok: false,
      error: "You do not have access to the selected business.",
    };
  }

  await setActiveBusinessCookie(membership.business_id);
  revalidatePath("/", "layout");

  return { ok: true };
}
