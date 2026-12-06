import { z } from "zod";

export const BUSINESS_TYPES = [
  "Clothing & Fashion",
  "Beauty & Skincare",
  "Food & Bakery",
  "Jewelry & Accessories",
  "Home & Decor",
  "Electronics & Gadgets",
  "Handmade & Crafts",
  "Digital Products",
  "Services",
  "Other",
] as const;

export const BUSINESS_CURRENCIES = [
  { code: "USD", label: "USD — US Dollar ($)" },
  { code: "AED", label: "AED — UAE Dirham" },
  { code: "EUR", label: "EUR — Euro (€)" },
  { code: "GBP", label: "GBP — British Pound (£)" },
  { code: "INR", label: "INR — Indian Rupee (₹)" },
  { code: "SAR", label: "SAR — Saudi Riyal" },
  { code: "QAR", label: "QAR — Qatari Riyal" },
  { code: "KWD", label: "KWD — Kuwaiti Dinar" },
  { code: "OMR", label: "OMR — Omani Rial" },
  { code: "BHD", label: "BHD — Bahraini Dinar" },
  { code: "PKR", label: "PKR — Pakistani Rupee" },
  { code: "BDT", label: "BDT — Bangladeshi Taka" },
  { code: "LKR", label: "LKR — Sri Lankan Rupee" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "AUD", label: "AUD — Australian Dollar" },
  { code: "SGD", label: "SGD — Singapore Dollar" },
  { code: "MYR", label: "MYR — Malaysian Ringgit" },
  { code: "JPY", label: "JPY — Japanese Yen (¥)" },
  { code: "CNY", label: "CNY — Chinese Yuan" },
  { code: "CHF", label: "CHF — Swiss Franc" },
  { code: "NZD", label: "NZD — New Zealand Dollar" },
  { code: "ZAR", label: "ZAR — South African Rand" },
  { code: "EGP", label: "EGP — Egyptian Pound" },
  { code: "NGN", label: "NGN — Nigerian Naira" },
  { code: "TRY", label: "TRY — Turkish Lira" },
] as const;

export const BUSINESS_TIMEZONES = [
  { value: "UTC", label: "UTC — Coordinated Universal Time" },
  { value: "Asia/Dubai", label: "Asia/Dubai (UTC+04:00)" },
  { value: "Asia/Muscat", label: "Asia/Muscat (UTC+04:00)" },
  { value: "Asia/Riyadh", label: "Asia/Riyadh (UTC+03:00)" },
  { value: "Asia/Qatar", label: "Asia/Qatar (UTC+03:00)" },
  { value: "Asia/Kuwait", label: "Asia/Kuwait (UTC+03:00)" },
  { value: "Asia/Bahrain", label: "Asia/Bahrain (UTC+03:00)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (UTC+05:30)" },
  { value: "Asia/Karachi", label: "Asia/Karachi (UTC+05:00)" },
  { value: "Asia/Dhaka", label: "Asia/Dhaka (UTC+06:00)" },
  { value: "Asia/Colombo", label: "Asia/Colombo (UTC+05:30)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (UTC+08:00)" },
  { value: "Asia/Kuala_Lumpur", label: "Asia/Kuala_Lumpur (UTC+08:00)" },
  { value: "Asia/Shanghai", label: "Asia/Shanghai (UTC+08:00)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (UTC+09:00)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "Europe/Paris", label: "Europe/Paris (CET/CEST)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (CET/CEST)" },
  { value: "Europe/Istanbul", label: "Europe/Istanbul (UTC+03:00)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "America/Chicago", label: "America/Chicago (CT)" },
  { value: "America/Denver", label: "America/Denver (MT)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PT)" },
  { value: "America/Toronto", label: "America/Toronto (ET)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AEST/AEDT)" },
  { value: "Pacific/Auckland", label: "Pacific/Auckland (NZST/NZDT)" },
  { value: "Africa/Cairo", label: "Africa/Cairo (EET)" },
  { value: "Africa/Johannesburg", label: "Africa/Johannesburg (SAST)" },
  { value: "Africa/Lagos", label: "Africa/Lagos (WAT)" },
] as const;

export function isValidCurrencyCode(code: string): boolean {
  if (!/^[A-Z]{3}$/.test(code)) return false;
  try {
    new Intl.NumberFormat("en-US", { style: "currency", currency: code });
    return true;
  } catch {
    return false;
  }
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const businessProfileFieldsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters.")
    .max(80, "Business name must be 80 characters or fewer."),
  businessType: z.enum(BUSINESS_TYPES, {
    message: "Please select a business category.",
  }),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isValidCurrencyCode, "Please select a valid currency."),
  timezone: z
    .string()
    .trim()
    .refine(isValidTimeZone, "Please select a valid timezone."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid business email address.")
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number must be 30 characters or fewer.")
    .optional()
    .or(z.literal("")),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export const createBusinessSchema = businessProfileFieldsSchema;
export const updateBusinessSettingsSchema = businessProfileFieldsSchema;

export const switchBusinessSchema = z.object({
  businessId: z.string().uuid("Invalid business identifier."),
});
