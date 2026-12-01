"use server";

import { redirect } from "next/navigation";
import { clearActiveBusinessCookie } from "@/lib/auth/dal";
import { getAppUrl } from "@/lib/env";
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

  const supabase = await createClient();
  const appUrl = getAppUrl();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${appUrl}/auth/callback`,
    },
  });

  if (error) {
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
