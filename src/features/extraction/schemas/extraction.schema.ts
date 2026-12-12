import { z } from "zod";
import { EXTRACTION_CONFIG } from "../../../constants/extraction-config";

const decimalStringSchema = z
  .string()
  .trim()
  .regex(/^-?\d+(\.\d{1,4})?$/, "Must be a valid decimal string")
  .nullable();

export const extractedLineItemSchema = z.object({
  itemName: z.string().trim().min(1).max(240),
  quantity: decimalStringSchema.optional().default(null),
  unitPrice: decimalStringSchema.optional().default(null),
  taxAmount: decimalStringSchema.optional().default(null),
  totalPrice: decimalStringSchema.optional().default(null),
  sourcePage: z.number().int().positive().nullable().optional().default(null),
});

export const structuredExtractionSchema = z.object({
  schemaVersion: z.string().default(EXTRACTION_CONFIG.schemaVersion),
  documentType: z
    .enum(["receipt", "invoice", "bill", "credit_note", "non_financial", "unknown"])
    .default("receipt"),
  isFinancialDocument: z.boolean().default(true),
  documentLanguage: z.string().trim().max(32).nullable().default(null),
  pageCount: z.number().int().positive().nullable().default(null),

  merchantName: z.string().trim().max(200).nullable().default(null),
  merchantAddress: z.string().trim().max(400).nullable().default(null),
  merchantTaxId: z.string().trim().max(64).nullable().default(null),

  receiptNumber: z.string().trim().max(100).nullable().default(null),
  invoiceNumber: z.string().trim().max(100).nullable().default(null),
  transactionDate: z.string().trim().max(64).nullable().default(null),
  transactionTime: z.string().trim().max(32).nullable().default(null),
  paymentMethod: z.string().trim().max(100).nullable().default(null),
  currency: z.string().trim().max(16).nullable().default(null),

  subtotal: decimalStringSchema.default(null),
  taxAmount: decimalStringSchema.default(null),
  discountAmount: decimalStringSchema.default(null),
  shippingAmount: decimalStringSchema.default(null),
  serviceCharge: decimalStringSchema.default(null),
  roundingAdjustment: decimalStringSchema.default(null),
  totalAmount: decimalStringSchema.default(null),

  lineItems: z.array(extractedLineItemSchema).default([]),

  suggestedCategory: z.string().trim().max(64).nullable().default("Uncategorized"),
  description: z.string().trim().max(500).nullable().default(null),

  missingFields: z.array(z.string()).default([]),
  ambiguousFields: z.array(z.string()).default([]),
  validationWarnings: z.array(z.string()).default([]),
  requiresReview: z.boolean().default(false),
});

export type ExtractedLineItem = z.infer<typeof extractedLineItemSchema>;
export type StructuredExtraction = z.infer<typeof structuredExtractionSchema>;
