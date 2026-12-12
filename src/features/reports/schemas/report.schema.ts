import { z } from "zod";
import {
  currencyCodeSchema,
  isoDateSchema,
} from "../../../lib/validations/common.schema";

export const reportGroupingSchema = z.enum([
  "date",
  "category",
  "merchant",
  "payment_method",
]);

export const reportConfigSchema = z.object({
  includeCoverSummary: z.boolean().default(true),
  includeExpenseTable: z.boolean().default(true),
  includeCategoryBreakdown: z.boolean().default(true),
  includeTaxSummary: z.boolean().default(true),
  includeLineItems: z.boolean().default(false),
  includePaymentMethodSummary: z.boolean().default(true),
  includeReceiptAppendix: z.boolean().default(true),
  includeNotes: z.boolean().default(true),
  groupBy: reportGroupingSchema.default("date"),
  reimbursementMode: z.boolean().default(false),
});

export const createReportSchema = z
  .object({
    report_name: z.string().trim().min(2, "Report name is required").max(160),
    description: z.string().trim().max(1000).nullable().optional(),
    business_name: z.string().trim().max(160).nullable().optional(),
    prepared_for: z.string().trim().max(160).nullable().optional(),
    period_start: isoDateSchema.nullable().optional(),
    period_end: isoDateSchema.nullable().optional(),
    currency: currencyCodeSchema.default("INR"),
    expense_ids: z
      .array(z.string().uuid())
      .min(1, "Select at least one verified expense")
      .max(500),
    config: reportConfigSchema.optional(),
  })
  .refine(
    (data) => {
      if (data.period_start && data.period_end) {
        return data.period_end >= data.period_start;
      }
      return true;
    },
    {
      message: "End date must be on or after start date",
      path: ["period_end"],
    }
  );

export const updateReportSchema = z
  .object({
    report_name: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    business_name: z.string().trim().max(160).nullable().optional(),
    prepared_for: z.string().trim().max(160).nullable().optional(),
    period_start: isoDateSchema.nullable().optional(),
    period_end: isoDateSchema.nullable().optional(),
    currency: currencyCodeSchema.optional(),
    expense_ids: z.array(z.string().uuid()).min(1).max(500).optional(),
    config: reportConfigSchema.optional(),
  })
  .refine(
    (data) => {
      if (data.period_start && data.period_end) {
        return data.period_end >= data.period_start;
      }
      return true;
    },
    {
      message: "End date must be on or after start date",
      path: ["period_end"],
    }
  );

export const finalizeReportSchema = z.object({
  acknowledgePreviouslyReported: z.boolean().optional().default(false),
  allowOutOfPeriod: z.boolean().optional().default(false),
});

export const exportFormatSchema = z.enum(["pdf", "excel", "csv"]);
