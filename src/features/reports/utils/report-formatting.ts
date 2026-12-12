import Decimal from "decimal.js";

/**
 * Formats a monetary value with 2 decimal places using ISO currency code
 * when PDF built-in fonts cannot reliably render non-ASCII currency symbols
 * like the Indian Rupee sign (₹).
 */
export function formatPdfMoney(
  amount: number | string | null | undefined,
  currency: string
): string {
  if (amount === null || amount === undefined || amount === "") {
    return "—";
  }
  try {
    const dec = new Decimal(amount);
    const neg = dec.isNegative();
    const absFormatted = dec
      .abs()
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toFixed(2);
    const withCommas = absFormatted.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const code = (currency || "INR").toUpperCase();
    return neg ? `-${code} ${withCommas}` : `${code} ${withCommas}`;
  } catch {
    return "—";
  }
}

export function formatDisplayMoney(
  amount: number | string | null | undefined,
  currency: string
): string {
  if (amount === null || amount === undefined || amount === "") {
    return "—";
  }
  const num = Number(amount);
  if (!Number.isFinite(num)) return "—";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return formatPdfMoney(amount, currency);
  }
}

export function formatIsoPeriod(
  start: string | null | undefined,
  end: string | null | undefined
): string {
  if (start && end) return `${start} to ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Through ${end}`;
  return "Selected expenses (no fixed period)";
}

export type ReportPeriodPreset =
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "this_quarter"
  | "this_year"
  | "custom";

export function resolveReportPeriodPreset(
  preset: ReportPeriodPreset,
  now = new Date()
): { start: string; end: string } {
  const toIso = (d: Date) => d.toISOString().slice(0, 10);
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (preset) {
    case "7d": {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { start: toIso(start), end: toIso(now) };
    }
    case "30d": {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      return { start: toIso(start), end: toIso(now) };
    }
    case "this_month": {
      return {
        start: toIso(new Date(y, m, 1)),
        end: toIso(now),
      };
    }
    case "last_month": {
      return {
        start: toIso(new Date(y, m - 1, 1)),
        end: toIso(new Date(y, m, 0)),
      };
    }
    case "this_quarter": {
      const qStartMonth = Math.floor(m / 3) * 3;
      return {
        start: toIso(new Date(y, qStartMonth, 1)),
        end: toIso(now),
      };
    }
    case "this_year": {
      return {
        start: toIso(new Date(y, 0, 1)),
        end: toIso(now),
      };
    }
    default:
      return { start: toIso(new Date(y, m, 1)), end: toIso(now) };
  }
}
