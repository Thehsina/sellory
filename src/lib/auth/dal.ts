import "server-only";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import {
  hasRequiredRole,
  resolveActiveMembership,
  type BusinessSummary,
  type UserBusinessMembership,
} from "@/lib/auth/business-context";
import { isDemoUserEmail } from "@/lib/auth/demo";
import { createClient } from "@/lib/supabase/server";
import type { BusinessRole } from "@/types/database";

export const ACTIVE_BUSINESS_COOKIE = "sellory_active_business_id";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  isDemo: boolean;
}

export interface BusinessContext {
  user: AuthenticatedUser;
  business: BusinessSummary;
  role: BusinessRole;
  businesses: UserBusinessMembership[];
  isDemo: boolean;
}

export async function setActiveBusinessCookie(businessId: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_BUSINESS_COOKIE, businessId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearActiveBusinessCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_BUSINESS_COOKIE);
}

/**
 * Loads the current authenticated user from Supabase Auth without redirecting.
 * Returns null if unauthenticated.
 */
export const getOptionalUser = cache(
  async (): Promise<AuthenticatedUser | null> => {
    await connection();

    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, email, full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    const fallbackName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "";

    const resolvedEmail = profile?.email ?? user.email ?? "";

    return {
      id: user.id,
      email: resolvedEmail,
      fullName: profile?.full_name?.trim() || fallbackName || "Sellory User",
      avatarUrl: profile?.avatar_url ?? null,
      isDemo: isDemoUserEmail(resolvedEmail),
    };
  }
);

/**
 * Verifies authentication on the server via Supabase Auth (getUser).
 * Redirects unauthenticated callers to /login.
 */
export const requireUser = cache(async (): Promise<AuthenticatedUser> => {
  const user = await getOptionalUser();
  if (!user) {
    redirect("/login");
  }
  return user;
});

/**
 * Loads all active businesses the authenticated user is a verified member of.
 */
export const getUserBusinesses = cache(
  async (userId: string): Promise<UserBusinessMembership[]> => {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("business_members")
      .select(
        `
        role,
        business:businesses (
          id,
          name,
          slug,
          business_type,
          description,
          currency,
          timezone,
          email,
          phone,
          logo_url
        )
      `
      )
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: true });

    if (error || !data) {
      return [];
    }

    const memberships: UserBusinessMembership[] = [];
    for (const row of data) {
      const biz = Array.isArray(row.business) ? row.business[0] : row.business;
      if (!biz) continue;

      memberships.push({
        role: row.role,
        business: {
          id: biz.id,
          name: biz.name,
          slug: biz.slug,
          businessType: biz.business_type,
          description: biz.description,
          currency: biz.currency,
          timezone: biz.timezone,
          email: biz.email,
          phone: biz.phone,
          logoUrl: biz.logo_url,
        },
      });
    }

    return memberships;
  }
);

async function resolveContextForUser(
  user: AuthenticatedUser
): Promise<BusinessContext | null> {
  const businesses = await getUserBusinesses(user.id);
  if (businesses.length === 0) {
    return null;
  }

  const cookieStore = await cookies();
  const preferredBusinessId = cookieStore.get(ACTIVE_BUSINESS_COOKIE)?.value;
  const active = resolveActiveMembership(businesses, preferredBusinessId);

  if (!active) {
    return null;
  }

  return {
    user,
    business: active.business,
    role: active.role,
    businesses,
    isDemo: user.isDemo,
  };
}

/**
 * Resolves the authenticated user and active business without redirecting.
 * Returns null if the user is unauthenticated or has no active business membership.
 */
export const getOptionalBusinessContext = cache(
  async (): Promise<BusinessContext | null> => {
    const user = await getOptionalUser();
    if (!user) {
      return null;
    }
    return resolveContextForUser(user);
  }
);

/**
 * Verifies both authentication AND active business authorization on the server.
 * Never trusts client-supplied business IDs without matching an active business_members row.
 */
export const requireBusinessContext = cache(
  async (): Promise<BusinessContext> => {
    const user = await requireUser();
    const context = await resolveContextForUser(user);

    if (!context) {
      redirect("/onboarding");
    }

    return context;
  }
);

/**
 * Enforces role-based authorization for routes restricted to specific business roles.
 */
export async function requireBusinessRole(
  allowedRoles: readonly BusinessRole[]
): Promise<BusinessContext> {
  const context = await requireBusinessContext();
  if (!hasRequiredRole(context.role, allowedRoles)) {
    notFound();
  }
  return context;
}
