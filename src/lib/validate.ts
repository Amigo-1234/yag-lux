import { z } from "zod";
export const email = z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email address."));
export const phone = z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a valid phone number.");
const req = (label: string, max = 120) => z.string().trim().min(1, `Enter your ${label}.`).max(max);
export const addressSchema = z.object({
  country: z.string().length(2, "Choose a country."), state: req("state or region"), city: req("city"), line1: req("delivery address", 300), postal_code: z.string().trim().max(20).default(""),
});
export const checkoutSchema = z.object({
  fullName: req("full name").refine((s) => s.length >= 3, "Enter your full name."), email, phone, address: addressSchema, billing: addressSchema.nullable(),
  shippingMethodId: z.uuid("Choose a delivery option."), notes: z.string().max(500).default(""), giftMessage: z.string().max(300).default(""), giftWrap: z.boolean().default(false), giftReceipt: z.boolean().default(false),
  saveAddress: z.boolean().default(false), expectedTotal: z.number().int().nonnegative(), checkoutKey: z.uuid(),
});
export type CheckoutValues = z.input<typeof checkoutSchema>;
export const password = z.string().min(10, "Use at least 10 characters.").max(200);
export function fieldErrors(e: z.ZodError) { const out: Record<string, string> = {}; for (const i of e.issues) out[i.path.join(".")] ??= i.message; return out; }
