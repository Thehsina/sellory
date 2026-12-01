"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { extractFieldErrors } from "@/features/auth/schemas";
import { parseCustomerFormData } from "@/features/customers/schemas";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export interface CustomerActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

async function checkDuplicateCustomer(params: {
  businessId: string;
  email: string;
  phone: string;
  excludeCustomerId?: string;
}): Promise<{ field: string; message: string } | null> {
  const supabase = await createClient();

  if (params.email) {
    let query = supabase
      .from("customers")
      .select("id")
      .eq("business_id", params.businessId)
      .ilike("email", params.email);

    if (params.excludeCustomerId) {
      query = query.neq("id", params.excludeCustomerId);
    }

    const { data } = await query.limit(1).maybeSingle();
    if (data) {
      return {
        field: "email",
        message: "A customer with this email address already exists.",
      };
    }
  }

  if (params.phone) {
    let query = supabase
      .from("customers")
      .select("id")
      .eq("business_id", params.businessId)
      .eq("phone", params.phone);

    if (params.excludeCustomerId) {
      query = query.neq("id", params.excludeCustomerId);
    }

    const { data } = await query.limit(1).maybeSingle();
    if (data) {
      return {
        field: "phone",
        message: "A customer with this phone number already exists.",
      };
    }
  }

  return null;
}

export async function createCustomerAction(
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  const { business } = await requireBusinessContext();

  const parsed = parseCustomerFormData(formData);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const email = parsed.data.email?.toLowerCase() || "";
  const phone = parsed.data.phone || "";

  const duplicate = await checkDuplicateCustomer({
    businessId: business.id,
    email,
    phone,
  });

  if (duplicate) {
    return {
      status: "error",
      message: duplicate.message,
      fieldErrors: { [duplicate.field]: duplicate.message },
    };
  }

  const supabase = await createClient();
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
    .select("id")
    .single();

  if (error || !created) {
    return {
      status: "error",
      message: "Unable to create customer right now. Please try again.",
    };
  }

  revalidatePath("/customers");
  redirect(`/customers/${created.id}`);
}

export async function updateCustomerAction(
  customerId: string,
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  const { business } = await requireBusinessContext();

  if (!z.string().uuid().safeParse(customerId).success) {
    return { status: "error", message: "Invalid customer identifier." };
  }

  const parsed = parseCustomerFormData(formData);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const email = parsed.data.email?.toLowerCase() || "";
  const phone = parsed.data.phone || "";

  const duplicate = await checkDuplicateCustomer({
    businessId: business.id,
    email,
    phone,
    excludeCustomerId: customerId,
  });

  if (duplicate) {
    return {
      status: "error",
      message: duplicate.message,
      fieldErrors: { [duplicate.field]: duplicate.message },
    };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("customers")
    .update({
      name: parsed.data.name,
      email: email || null,
      phone: phone || null,
      whatsapp_number: parsed.data.whatsappNumber || null,
      instagram_handle: parsed.data.instagramHandle || null,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
    })
    .eq("id", customerId)
    .eq("business_id", business.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      status: "error",
      message: "Unable to update customer right now. Please try again.",
    };
  }

  if (!updated) {
    return {
      status: "error",
      message: "Customer not found in your active business.",
    };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
  redirect(`/customers/${customerId}`);
}

export async function deleteCustomerAction(
  customerId: string,
  redirectAfter = false
): Promise<{ ok: boolean; error?: string }> {
  const { business, role } = await requireBusinessContext();

  if (!hasRequiredRole(role, ["owner", "admin"])) {
    return {
      ok: false,
      error: "Only business owners and admins can delete customers.",
    };
  }

  if (!z.string().uuid().safeParse(customerId).success) {
    return { ok: false, error: "Invalid customer identifier." };
  }

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("customers")
    .delete()
    .eq("id", customerId)
    .eq("business_id", business.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: "Unable to delete customer right now. Please try again.",
    };
  }

  if (!deleted) {
    return { ok: false, error: "Customer not found in this business." };
  }

  revalidatePath("/customers");

  if (redirectAfter) {
    redirect("/customers");
  }

  return { ok: true };
}
