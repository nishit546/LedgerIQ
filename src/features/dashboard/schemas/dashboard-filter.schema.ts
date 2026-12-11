import { z } from "zod";
import { currencyCodeSchema, isoDateSchema } from "@/lib/validations/common.schema";

export const dateRangePresetSchema = z.enum([
  "7d",
  "30d",
  "this_month",
  "last_month",
  "this_year",
  "all_time",
  "custom",
]);

export const dashboardFilterParamsSchema = z.object({
  range: dateRangePresetSchema.catch("this_month"),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  currency: currencyCodeSchema.optional(),
});

export function parseDashboardSearchParams(
  raw: {
    range?: string;
    from?: string;
    to?: string;
    currency?: string;
  },
  defaultCurrency: string
) {
  const parsed = dashboardFilterParamsSchema.safeParse({
    range: raw.range,
    from: raw.from || undefined,
    to: raw.to || undefined,
    currency: raw.currency || undefined,
  });

  if (!parsed.success) {
    return {
      range: "this_month" as const,
      from: undefined,
      to: undefined,
      currency: defaultCurrency,
    };
  }

  const data = parsed.data;
  const validCustom =
    data.range === "custom" && data.from && data.to && data.to >= data.from;

  return {
    range: data.range === "custom" && !validCustom ? "this_month" : data.range,
    from: validCustom ? data.from : undefined,
    to: validCustom ? data.to : undefined,
    currency: data.currency ?? defaultCurrency,
  };
}
