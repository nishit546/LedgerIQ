import { z } from "zod";
import {
  currencyCodeSchema,
  isoDateSchema,
  monetaryAmountSchema,
  nullableMonetaryAmountSchema,
} from "@/lib/validations/common.schema";

export const expenseStatusSchema = z.enum([
  "draft",
  "needs_review",
  "verified",
  "rejected",
]);

export const expenseItemSchema = z.object({
  item_name: z.string().trim().min(1, "Item name is required").max(200),
  quantity: z.number().finite().nullable().optional(),
  unit_price: nullableMonetaryAmountSchema.optional(),
  tax_amount: nullableMonetaryAmountSchema.optional(),
  total_price: nullableMonetaryAmountSchema.optional(),
  position: z.number().int().min(0).default(0),
});

/**
 * Draft expense schema: allows incomplete or uncertain extracted fields
 * without coercing missing monetary values to zero.
 */
export const draftExpenseSchema = z.object({
  receipt_id: z.string().uuid().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  merchant_name: z.string().trim().max(200).nullable().optional(),
  merchant_address: z.string().trim().max(400).nullable().optional(),
  receipt_number: z.string().trim().max(100).nullable().optional(),
  transaction_date: isoDateSchema.nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  currency: currencyCodeSchema.default("INR"),
  subtotal: nullableMonetaryAmountSchema.optional(),
  tax_amount: nullableMonetaryAmountSchema.optional(),
  discount_amount: nullableMonetaryAmountSchema.optional(),
  total_amount: nullableMonetaryAmountSchema.optional(),
  payment_method: z.string().trim().max(100).nullable().optional(),
  status: z.enum(["draft", "needs_review", "rejected"]).default("draft"),
  notes: z.string().trim().max(1000).nullable().optional(),
});

/**
 * Verified expense schema: enforces all required fields matching PostgreSQL
 * constraint `chk_expenses_verified_required_fields`.
 */
export const verifiedExpenseSchema = z.object({
  receipt_id: z.string().uuid().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  merchant_name: z
    .string()
    .trim()
    .min(1, "Merchant name is required for verification")
    .max(200),
  merchant_address: z.string().trim().max(400).nullable().optional(),
  receipt_number: z.string().trim().max(100).nullable().optional(),
  transaction_date: isoDateSchema,
  description: z.string().trim().max(500).nullable().optional(),
  currency: currencyCodeSchema,
  subtotal: nullableMonetaryAmountSchema.optional(),
  tax_amount: nullableMonetaryAmountSchema.optional(),
  discount_amount: nullableMonetaryAmountSchema.optional(),
  total_amount: monetaryAmountSchema,
  payment_method: z.string().trim().max(100).nullable().optional(),
  status: z.literal("verified"),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type DraftExpenseInput = z.infer<typeof draftExpenseSchema>;
export type VerifiedExpenseInput = z.infer<typeof verifiedExpenseSchema>;
export type ExpenseItemInput = z.infer<typeof expenseItemSchema>;
