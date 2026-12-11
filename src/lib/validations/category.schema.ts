import { z } from "zod";

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(64, "Category name must be 64 characters or fewer"),
  description: z.string().trim().max(240).nullable().optional(),
  icon: z.string().trim().max(48).nullable().optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
    .nullable()
    .optional(),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
