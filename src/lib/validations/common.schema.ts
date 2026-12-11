import { z } from "zod";

export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO 4217 code");

/**
 * Validates monetary values compatible with PostgreSQL NUMERIC(18,4) without
 * silently coercing missing values to zero. Supports negative values for refunds.
 */
export const monetaryAmountSchema = z
  .number()
  .finite("Amount must be a finite number")
  .refine(
    (val) => Math.abs(val) <= 99999999999999.9999,
    "Amount exceeds NUMERIC(18,4) range"
  );

export const nullableMonetaryAmountSchema = monetaryAmountSchema.nullable();

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format");

export const paginationSchema = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0),
});
