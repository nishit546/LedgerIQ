import { z } from "zod";
import {
  currencyCodeSchema,
  isoDateSchema,
  nullableMonetaryAmountSchema,
} from "../../../lib/validations/common.schema";

export const expenseLineItemPatchSchema = z.object({
  id: z.string().uuid().optional(),
  item_name: z.string().trim().min(1, "Item name is required").max(240),
  quantity: z.number().finite().nullable().optional(),
  unit_price: nullableMonetaryAmountSchema.optional(),
  tax_amount: nullableMonetaryAmountSchema.optional(),
  total_price: nullableMonetaryAmountSchema.optional(),
});

export const expensePatchSchema = z.object({
  expectedRevision: z.number().int().min(1),
  category_id: z.string().uuid().nullable().optional(),
  merchant_name: z.string().trim().max(200).nullable().optional(),
  merchant_address: z.string().trim().max(400).nullable().optional(),
  receipt_number: z.string().trim().max(100).nullable().optional(),
  transaction_date: isoDateSchema.nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  currency: currencyCodeSchema.nullable().optional(),
  subtotal: nullableMonetaryAmountSchema.optional(),
  tax_amount: nullableMonetaryAmountSchema.optional(),
  discount_amount: nullableMonetaryAmountSchema.optional(),
  total_amount: nullableMonetaryAmountSchema.optional(),
  payment_method: z.string().trim().max(100).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  line_items: z.array(expenseLineItemPatchSchema).optional(),
  confirmVerifiedEdit: z.boolean().optional().default(false),
});

export const verifyExpenseSchema = z.object({
  expectedRevision: z.number().int().min(1),
  acknowledgedWarnings: z.array(z.string()).optional().default([]),
});

export const rejectExpenseSchema = z.object({
  expectedRevision: z.number().int().min(1),
  reason: z
    .string()
    .trim()
    .min(2, "Please provide a rejection reason")
    .max(300),
});

export const restoreExpenseSchema = z.object({
  expectedRevision: z.number().int().min(1),
});

export const manualExpenseCreateSchema = z.object({
  merchant_name: z.string().trim().max(200).nullable().optional(),
  merchant_address: z.string().trim().max(400).nullable().optional(),
  receipt_number: z.string().trim().max(100).nullable().optional(),
  transaction_date: isoDateSchema.nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  currency: currencyCodeSchema.default("INR"),
  subtotal: nullableMonetaryAmountSchema.optional(),
  tax_amount: nullableMonetaryAmountSchema.optional(),
  discount_amount: nullableMonetaryAmountSchema.optional(),
  total_amount: nullableMonetaryAmountSchema.optional(),
  payment_method: z.string().trim().max(100).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  receipt_id: z.string().uuid().nullable().optional(),
  verifyImmediately: z.boolean().optional().default(false),
});

export const duplicateResolveSchema = z.object({
  candidateId: z.string().uuid(),
  action: z.enum([
    "keep_both",
    "mark_current_duplicate",
    "mark_candidate_duplicate",
  ]),
  reason: z.string().trim().max(300).optional(),
});

export const bulkVerifySchema = z.object({
  expenseIds: z.array(z.string().uuid()).min(1).max(50),
  confirmedReviewed: z.literal(true),
});

export const bulkUpdateCategorySchema = z.object({
  expenseIds: z.array(z.string().uuid()).min(1).max(50),
  categoryId: z.string().uuid().nullable(),
});
