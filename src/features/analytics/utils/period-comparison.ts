import Decimal from "decimal.js";
import type {
  AnalyticsComparisonMode,
  AnalyticsDatePreset,
  AnalyticsInterval,
} from "../types/analytics.types";

export interface ResolvedAnalyticsRange {
  preset: AnalyticsDatePreset;
  startDate: string | null;
  endDate: string | null;
  label: string;
  monthSpan: number;
  recommendedInterval: AnalyticsInterval;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function formatUtcIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDaysUtc(iso: string, days: number): string {
  const d = parseIsoUtc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return formatUtcIso(d);
}

function daysInclusive(startIso: string, endIso: string): number {
  const ms = parseIsoUtc(endIso).getTime() - parseIsoUtc(startIso).getTime();
  return Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)) + 1);
}

export function resolveAnalyticsDateRange(
  preset: AnalyticsDatePreset,
  customStart?: string | null,
  customEnd?: string | null,
  now = new Date()
): ResolvedAnalyticsRange {
  const todayIso = toIsoDate(now);
  const y = now.getFullYear();
  const m = now.getMonth();

  if (preset === "all_time") {
    return {
      preset,
      startDate: null,
      endDate: null,
      label: "All time",
      monthSpan: 1,
      recommendedInterval: "month",
    };
  }

  let startDate: string;
  let endDate: string;
  let label: string;

  switch (preset) {
    case "7d":
      startDate = addDaysUtc(todayIso, -6);
      endDate = todayIso;
      label = "Last 7 days";
      break;
    case "30d":
      startDate = addDaysUtc(todayIso, -29);
      endDate = todayIso;
      label = "Last 30 days";
      break;
    case "90d":
      startDate = addDaysUtc(todayIso, -89);
      endDate = todayIso;
      label = "Last 90 days";
      break;
    case "this_month":
      startDate = toIsoDate(new Date(y, m, 1));
      endDate = todayIso;
      label = "This month";
      break;
    case "last_month":
      startDate = toIsoDate(new Date(y, m - 1, 1));
      endDate = toIsoDate(new Date(y, m, 0));
      label = "Last month";
      break;
    case "this_quarter": {
      const qStart = Math.floor(m / 3) * 3;
      startDate = toIsoDate(new Date(y, qStart, 1));
      endDate = todayIso;
      label = "This quarter";
      break;
    }
    case "this_year":
      startDate = `${y}-01-01`;
      endDate = todayIso;
      label = "This year";
      break;
    case "last_year":
      startDate = `${y - 1}-01-01`;
      endDate = `${y - 1}-12-31`;
      label = "Last year";
      break;
    case "custom":
      startDate = customStart || toIsoDate(new Date(y, m, 1));
      endDate = customEnd || todayIso;
      if (endDate < startDate) {
        const tmp = startDate;
        startDate = endDate;
        endDate = tmp;
      }
      label = `${startDate} to ${endDate}`;
      break;
    default:
      startDate = toIsoDate(new Date(y, m, 1));
      endDate = todayIso;
      label = "This month";
  }

  const days = daysInclusive(startDate, endDate);
  const monthSpan = Math.max(1, Number((days / 30.4375).toFixed(2)));
  const recommendedInterval: AnalyticsInterval =
    days <= 45 ? "day" : days <= 120 ? "week" : days <= 730 ? "month" : "quarter";

  return {
    preset,
    startDate,
    endDate,
    label,
    monthSpan,
    recommendedInterval,
  };
}

/**
 * Resolves the comparison period cleanly:
 * - For incomplete current periods (like `this_month`), compares like-for-like days
 *   (e.g., Dec 1-13 vs Nov 1-13) when `previous_month` or `previous_period` is used.
 */
export function resolveComparisonRange(
  currentStart: string | null,
  currentEnd: string | null,
  mode: AnalyticsComparisonMode
): { startDate: string; endDate: string; label: string } | null {
  if (mode === "none" || !currentStart || !currentEnd) return null;

  const spanDays = daysInclusive(currentStart, currentEnd);

  if (mode === "previous_year") {
    const s = parseIsoUtc(currentStart);
    const e = parseIsoUtc(currentEnd);
    s.setUTCFullYear(s.getUTCFullYear() - 1);
    e.setUTCFullYear(e.getUTCFullYear() - 1);
    const prevS = formatUtcIso(s);
    const prevE = formatUtcIso(e);
    return {
      startDate: prevS,
      endDate: prevE,
      label: `Previous year (${prevS} to ${prevE})`,
    };
  }

  if (mode === "previous_month") {
    const s = parseIsoUtc(currentStart);
    const prevMonthStart = new Date(
      Date.UTC(s.getUTCFullYear(), s.getUTCMonth() - 1, 1)
    );
    const prevMonthLastDay = new Date(
      Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), 0)
    ).getUTCDate();
    const clampedEndDay = Math.min(spanDays, prevMonthLastDay);
    const prevMonthEnd = new Date(
      Date.UTC(
        prevMonthStart.getUTCFullYear(),
        prevMonthStart.getUTCMonth(),
        clampedEndDay
      )
    );
    const prevS = formatUtcIso(prevMonthStart);
    const prevE = formatUtcIso(prevMonthEnd);
    return {
      startDate: prevS,
      endDate: prevE,
      label: `Previous month like-for-like (${prevS} to ${prevE})`,
    };
  }

  // Default: previous_period (immediately preceding equal-length window)
  const prevE = addDaysUtc(currentStart, -1);
  const prevS = addDaysUtc(prevE, -(spanDays - 1));
  return {
    startDate: prevS,
    endDate: prevE,
    label: `Previous period (${prevS} to ${prevE})`,
  };
}

/**
 * Computes percentage change without dividing by zero.
 * Returns null + human-readable explanation if baseline is zero.
 */
export function computeSafePercentChange(
  current: number,
  previous: number
): { percentChange: number | null; zeroBaselineNote: string | null } {
  const prevDec = new Decimal(previous);
  if (prevDec.isZero()) {
    return {
      percentChange: null,
      zeroBaselineNote:
        current === 0
          ? "No spending recorded in either period."
          : "Previous period spending was 0, so percentage change is undefined.",
    };
  }
  const currDec = new Decimal(current);
  const pct = currDec
    .minus(prevDec)
    .div(prevDec.abs())
    .times(100)
    .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
    .toNumber();

  return { percentChange: pct, zeroBaselineNote: null };
}
