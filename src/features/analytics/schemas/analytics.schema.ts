import { z } from "zod";
import {
  currencyCodeSchema,
  isoDateSchema,
} from "../../../lib/validations/common.schema";

export const analyticsTabSchema = z.enum([
  "overview",
  "spending",
  "merchants",
  "taxes",
  "processing",
]);

export const analyticsDatePresetSchema = z.enum([
  "7d",
  "30d",
  "90d",
  "this_month",
  "last_month",
  "this_quarter",
  "this_year",
  "last_year",
  "all_time",
  "custom",
]);

export const analyticsComparisonSchema = z.enum([
  "previous_period",
  "previous_month",
  "previous_year",
  "none",
]);

export const analyticsIntervalSchema = z.enum([
  "day",
  "week",
  "month",
  "quarter",
  "year",
]);

export const analyticsQuerySchema = z.object({
  tab: analyticsTabSchema.default("overview"),
  preset: analyticsDatePresetSchema.default("this_month"),
  startDate: isoDateSchema.nullable().optional(),
  endDate: isoDateSchema.nullable().optional(),
  currency: currencyCodeSchema.optional(),
  categoryId: z.string().uuid().nullable().optional(),
  merchant: z.string().trim().max(160).nullable().optional(),
  paymentMethod: z.string().trim().max(100).nullable().optional(),
  transactionType: z.enum(["all", "expense", "refund"]).default("all"),
  comparison: analyticsComparisonSchema.default("previous_period"),
  interval: analyticsIntervalSchema.optional(),
});

export const acknowledgeInsightSchema = z.object({
  insightType: z.string().trim().min(2).max(80),
  entityId: z.string().uuid().nullable().optional(),
  insightFingerprint: z.string().trim().min(6).max(200),
  status: z.enum(["active", "reviewed", "dismissed"]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const analyticsExportSchema = z.object({
  format: z.enum(["csv", "excel", "pdf"]),
  preset: analyticsDatePresetSchema.default("this_month"),
  startDate: isoDateSchema.nullable().optional(),
  endDate: isoDateSchema.nullable().optional(),
  currency: currencyCodeSchema,
  categoryId: z.string().uuid().nullable().optional(),
  merchant: z.string().trim().max(160).nullable().optional(),
  paymentMethod: z.string().trim().max(100).nullable().optional(),
  transactionType: z.enum(["all", "expense", "refund"]).default("all"),
});
