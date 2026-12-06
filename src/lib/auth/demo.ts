import "server-only";

export const DEMO_BUSINESS_ID = "00000000-0000-4000-8000-00000000d001";

export function getDemoUserEmail(): string {
  return (process.env.DEMO_USER_EMAIL || "demo@sellory.app")
    .trim()
    .toLowerCase();
}

export function getDemoCredentials(): {
  email: string;
  password: string;
} | null {
  const email = getDemoUserEmail();
  const password = process.env.DEMO_USER_PASSWORD?.trim();
  if (!password) {
    return null;
  }
  return { email, password };
}

export function isDemoUserEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === getDemoUserEmail();
}
