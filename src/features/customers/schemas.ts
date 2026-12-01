import { z } from "zod";

export const CUSTOMERS_PAGE_SIZE = 10;

const optionalPhone = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      if (!/^\+?[0-9\s().-]{7,25}$/.test(val)) return false;
      const digitCount = val.replace(/\D/g, "").length;
      return digitCount >= 7 && digitCount <= 18;
    },
    { message: "Enter a valid phone number (7–18 digits)." }
  )
  .optional()
  .or(z.literal(""));

export function normalizeInstagramHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "");
}

export const customerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Customer name is required.")
    .max(120, "Customer name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(160, "Email must be 160 characters or fewer.")
    .optional()
    .or(z.literal("")),
  phone: optionalPhone,
  whatsappNumber: optionalPhone,
  instagramHandle: z
    .string()
    .trim()
    .transform((val) => normalizeInstagramHandle(val))
    .refine(
      (val) => !val || (/^[A-Za-z0-9._]{1,64}$/.test(val)),
      {
        message:
          "Instagram handle can only contain letters, numbers, periods, and underscores.",
      }
    )
    .optional()
    .or(z.literal("")),
  address: z
    .string()
    .trim()
    .max(400, "Address must be 400 characters or fewer.")
    .optional()
    .or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be 1000 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export function parseCustomerFormData(formData: FormData) {
  return customerFormSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    whatsappNumber: formData.get("whatsappNumber") ?? "",
    instagramHandle: formData.get("instagramHandle") ?? "",
    address: formData.get("address") ?? "",
    notes: formData.get("notes") ?? "",
  });
}
