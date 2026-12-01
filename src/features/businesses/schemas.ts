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

export const createBusinessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters.")
    .max(80, "Business name must be 80 characters or fewer."),
  businessType: z.enum(BUSINESS_TYPES, {
    message: "Please select a business category.",
  }),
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

export const switchBusinessSchema = z.object({
  businessId: z.string().uuid("Invalid business identifier."),
});
