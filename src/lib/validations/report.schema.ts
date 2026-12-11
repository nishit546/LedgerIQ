import { z } from "zod";
import {
  currencyCodeSchema,
  isoDateSchema,
} from "@/lib/validations/common.schema";

export const reportStatusSchema = z.enum(["draft", "finalized", "archived"]);

export const reportMetadataSchema = z
  .object({
    report_name: z
      .string()
      .trim()
      .min(1, "Report name is required")
      .max(160, "Report name must be 160 characters or fewer"),
    report_number: z
      .string()
      .trim()
      .min(1, "Report number is required")
      .max(64),
    description: z.string().trim().max(500).nullable().optional(),
    period_start: isoDateSchema.nullable().optional(),
    period_end: isoDateSchema.nullable().optional(),
    currency: currencyCodeSchema.default("INR"),
  })
  .refine(
    (data) =>
      !data.period_start ||
      !data.period_end ||
      data.period_end >= data.period_start,
    {
      message: "Report end date cannot be earlier than start date",
      path: ["period_end"],
    }
  );

export type ReportMetadataInput = z.infer<typeof reportMetadataSchema>;
