"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  createBusinessSchema,
  switchBusinessSchema,
  updateBusinessSettingsSchema,
} from "@/features/businesses/schemas";
import { generateBusinessSlug } from "@/features/businesses/slug";
import {
  DEMO_BUSINESS_ID,
  isDemoUserEmail,
} from "@/lib/auth/demo";
import {
  requireBusinessContext,
  requireUser,
  setActiveBusinessCookie,
} from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface BusinessActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

function parseBusinessProfileForm(
  formData: FormData,
  schema: typeof createBusinessSchema | typeof updateBusinessSettingsSchema
) {
  return schema.safeParse({
    name: formData.get("name"),
    businessType: formData.get("businessType"),
    currency: formData.get("currency"),
    timezone: formData.get("timezone"),
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    description: formData.get("description") ?? "",
  });
}

export async function createBusinessAction(
  _prevState: BusinessActionState,
  formData: FormData
): Promise<BusinessActionState> {
  const user = await requireUser();

  if (isDemoUserEmail(user.email)) {
    return {
      status: "error",
      message: "Creating additional businesses is disabled in Demo Mode.",
    };
  }

  const parsed = parseBusinessProfileForm(formData, createBusinessSchema);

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
      p_currency: parsed.data.currency,
      p_timezone: parsed.data.timezone,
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

export async function updateBusinessSettingsAction(
  _prevState: BusinessActionState,
  formData: FormData
): Promise<BusinessActionState> {
  const { business, role } = await requireBusinessContext();

  if (role !== "owner" && role !== "admin") {
    return {
      status: "error",
      message: "Only workspace owners and admins can update business settings.",
    };
  }

  const parsed = parseBusinessProfileForm(
    formData,
    updateBusinessSettingsSchema
  );

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .update({
      name: parsed.data.name,
      business_type: parsed.data.businessType,
      currency: parsed.data.currency,
      timezone: parsed.data.timezone,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      description: parsed.data.description || null,
    })
    .eq("id", business.id);

  if (error) {
    console.error("[updateBusinessSettingsAction] update failed:", {
      code: error.code,
      message: error.message,
    });
    return {
      status: "error",
      message: "Unable to save business settings right now. Please try again.",
    };
  }

  revalidatePath("/", "layout");

  return {
    status: "success",
    message: "Business settings updated.",
  };
}

export async function resetDemoAction(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const context = await requireBusinessContext();

  if (!context.isDemo || context.business.id !== DEMO_BUSINESS_ID) {
    return {
      ok: false,
      error: "Demo reset is only available inside the dedicated Demo Mode.",
    };
  }

  const admin = createAdminClient();
  const { error } = await admin.rpc("reset_demo_workspace", {
    p_demo_user_id: context.user.id,
  });

  if (error) {
    console.error("[resetDemoAction] reset_demo_workspace failed:", {
      code: error.code,
      message: error.message,
    });
    return {
      ok: false,
      error: "Unable to reset the demo dataset right now. Please try again.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
