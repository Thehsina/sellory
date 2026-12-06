"use server";

import { redirect } from "next/navigation";
import {
  clearActiveBusinessCookie,
  setActiveBusinessCookie,
} from "@/lib/auth/dal";
import {
  DEMO_BUSINESS_ID,
  getDemoCredentials,
  isDemoUserEmail,
} from "@/lib/auth/demo";
import { getAppUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/features/auth/redirect";
import {
  extractFieldErrors,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/features/auth/schemas";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

function duplicateEmailErrorState(): AuthActionState {
  return {
    status: "error",
    message:
      "An account with this email already exists. Please sign in instead.",
    fieldErrors: {
      email: "This email is already registered.",
    },
  };
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    const message =
      error.code === "email_not_confirmed" ||
        error.message === "Email not confirmed"
        ? "Please confirm your email address before signing in."
        : error.status === 429
          ? "Too many sign-in attempts. Please wait a moment and try again."
          : "Invalid email or password.";

    return {
      status: "error",
      message,
    };
  }

  const destination = getSafeRedirectPath(parsed.data.next, "/dashboard");
  redirect(destination);
}

export async function signupAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  if (isDemoUserEmail(normalizedEmail)) {
    return duplicateEmailErrorState();
  }

  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createAdminClient();
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      return duplicateEmailErrorState();
    }
  }

  const supabase = await createClient();
  const appUrl = getAppUrl();

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${appUrl}/auth/callback`,
    },
  });

  if (error) {
    if (
      error.code === "user_already_exists" ||
      error.code === "email_exists" ||
      error.message.toLowerCase().includes("already registered")
    ) {
      return duplicateEmailErrorState();
    }

    const message =
      error.status === 429
        ? "Too many signup attempts. Please wait a moment and try again."
        : error.code === "weak_password"
          ? "Password does not meet security requirements."
          : "Unable to create your account. Please verify your details and try again.";

    return {
      status: "error",
      message,
    };
  }

  // Supabase returns a user with an empty identities array instead of an error
  // when email confirmation is enabled and the email is already registered.
  if (
    !data.user ||
    (Array.isArray(data.user.identities) && data.user.identities.length === 0)
  ) {
    return duplicateEmailErrorState();
  }

  // If email confirmation is disabled in Supabase, a session is returned immediately.
  if (data.session) {
    redirect("/dashboard");
  }

  return {
    status: "success",
    message:
      "Account created. Check your email inbox to confirm your address before signing in.",
  };
}

export async function forgotPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please enter a valid email address.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  if (isDemoUserEmail(parsed.data.email)) {
    return {
      status: "error",
      message: "Password reset is disabled for the shared demo account.",
    };
  }

  const supabase = await createClient();
  const appUrl = getAppUrl();

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${appUrl}/auth/callback?next=/reset-password`,
    }
  );

  if (error) {
    return {
      status: "error",
      message:
        error.status === 429
          ? "Too many reset requests. Please wait a moment and try again."
          : "Unable to send recovery email right now. Please try again shortly.",
    };
  }

  return {
    status: "success",
    message:
      "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message:
        "Your recovery session has expired. Please request a new password reset link.",
    };
  }

  if (isDemoUserEmail(user.email)) {
    return {
      status: "error",
      message: "Password changes are disabled in Demo Mode.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message:
        error.code === "same_password"
          ? "Your new password must be different from your current password."
          : "Unable to update your password. Please try again.",
    };
  }

  // Clear the recovery session so /login renders the confirmation notice instead of bouncing via proxy.
  await clearActiveBusinessCookie();
  await supabase.auth.signOut();
  redirect("/login?message=password_updated");
}

export async function signOutAction() {
  const supabase = await createClient();
  await clearActiveBusinessCookie();
  await supabase.auth.signOut();
  redirect("/login?message=signed_out");
}

export async function enterDemoAction(): Promise<AuthActionState> {
  const credentials = getDemoCredentials();
  if (!credentials) {
    return {
      status: "error",
      message:
        "Demo mode is not configured yet. Add DEMO_USER_PASSWORD to .env.local and run `npm run seed:demo`.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error || !data.user) {
    return {
      status: "error",
      message:
        "Demo workspace is currently unavailable. Run `npm run seed:demo` and try again.",
    };
  }

  const { data: membership } = await supabase
    .from("business_members")
    .select("business_id")
    .eq("user_id", data.user.id)
    .eq("business_id", DEMO_BUSINESS_ID)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    await clearActiveBusinessCookie();
    await supabase.auth.signOut();
    return {
      status: "error",
      message:
        "Demo workspace is not initialized yet. Run `npm run seed:demo` first.",
    };
  }

  await setActiveBusinessCookie(membership.business_id);
  redirect("/dashboard");
}
