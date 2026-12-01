/**
 * Generates a URL-safe slug matching PostgreSQL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$').
 */
export function generateBusinessSlug(name: string, suffix?: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  const cleanBase = base || "business";
  const randomSuffix =
    suffix ?? Math.random().toString(36).slice(2, 6).replace(/[^a-z0-9]/g, "0");

  return `${cleanBase}-${randomSuffix}`;
}
