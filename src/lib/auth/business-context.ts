import type { BusinessRole } from "@/types/database";

export interface BusinessSummary {
  id: string;
  name: string;
  slug: string;
  businessType: string | null;
  description: string | null;
  currency: string;
  timezone: string;
  email: string | null;
  phone: string | null;
  logoUrl: string | null;
}

export interface UserBusinessMembership {
  business: BusinessSummary;
  role: BusinessRole;
}

/**
 * Resolves the active business exclusively from the user's verified memberships.
 * Any missing, forged, or revoked cookie value falls back to the first verified business.
 */
export function resolveActiveMembership(
  memberships: UserBusinessMembership[],
  preferredBusinessId: string | null | undefined
): UserBusinessMembership | null {
  if (memberships.length === 0) {
    return null;
  }

  if (preferredBusinessId) {
    const matched = memberships.find(
      (item) => item.business.id === preferredBusinessId
    );
    if (matched) {
      return matched;
    }
  }

  return memberships[0];
}

export function hasRequiredRole(
  role: BusinessRole,
  allowedRoles: readonly BusinessRole[]
): boolean {
  return allowedRoles.includes(role);
}
