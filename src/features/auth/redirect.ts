/**
 * Validates internal redirect paths to prevent open-redirect vulnerabilities.
 * Rejects protocol-relative paths, backslashes, control characters, and external origins.
 */
export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/"
): string {
  if (!candidate) {
    return fallback;
  }

  const trimmed = candidate.trim();
    if (
      !trimmed.startsWith("/") ||
      trimmed.startsWith("//") ||
      trimmed.includes("\\") ||
      /[\u0000-\u001F\u007F]/.test(trimmed)
    ) {
      return fallback;
    }

    try {
      const parsed = new URL(trimmed, "http://localhost");
      if (
        parsed.origin !== "http://localhost" ||
        !parsed.pathname.startsWith("/") ||
        parsed.pathname.startsWith("//")
      ) {
        return fallback;
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return fallback;
    }
  }
