import {
  differenceInCalendarDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  endOfMonth,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns";
import type {
  DateRangePreset,
  ExpenseTrendPoint,
  ResolvedDateRange,
  TrendGranularity,
} from "@/features/dashboard/types/dashboard.types";

/**
 * Computes YYYY-MM-DD for "today" in the user's configured IANA timezone.
 */
function getTodayInTimezone(timezone: string): Date {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.format(new Date());
    return parseISO(parts);
  } catch {
    return parseISO(format(new Date(), "yyyy-MM-dd"));
  }
}

export function resolveDateRange(
  preset: DateRangePreset,
  timezone: string,
  customFrom?: string,
  customTo?: string
): ResolvedDateRange {
  const today = getTodayInTimezone(timezone);

  if (preset === "all_time") {
    return {
      preset,
      label: "All time",
      startDate: null,
      endDate: null,
      startTs: null,
      endTs: null,
      granularity: "month",
    };
  }

  let start: Date;
  let end: Date;
  let label: string;

  switch (preset) {
    case "7d":
      start = subDays(today, 6);
      end = today;
      label = "Last 7 days";
      break;
    case "30d":
      start = subDays(today, 29);
      end = today;
      label = "Last 30 days";
      break;
    case "last_month": {
      const prev = subMonths(today, 1);
      start = startOfMonth(prev);
      end = endOfMonth(prev);
      label = "Last month";
      break;
    }
    case "this_year":
      start = startOfYear(today);
      end = endOfYear(today);
      label = "This year";
      break;
    case "custom":
      if (customFrom && customTo) {
        start = parseISO(customFrom);
        end = parseISO(customTo);
        label = `${format(start, "MMM d, yyyy")} – ${format(end, "MMM d, yyyy")}`;
      } else {
        start = startOfMonth(today);
        end = today;
        label = "This month";
      }
      break;
    case "this_month":
    default:
      start = startOfMonth(today);
      end = today;
      label = "This month";
      break;
  }

  const startDate = format(start, "yyyy-MM-dd");
  const endDate = format(end, "yyyy-MM-dd");
  const daySpan = Math.max(1, differenceInCalendarDays(end, start) + 1);

  let granularity: TrendGranularity = "day";
  if (daySpan > 120) {
    granularity = "month";
  } else if (daySpan > 35) {
    granularity = "week";
  }

  return {
    preset,
    label,
    startDate,
    endDate,
    startTs: `${startDate}T00:00:00.000Z`,
    endTs: `${endDate}T23:59:59.999Z`,
    granularity,
  };
}

export function fillMissingTrendIntervals(
  rawPoints: Array<{ bucket_date: string; total_amount: number; expense_count: number }>,
  range: ResolvedDateRange
): ExpenseTrendPoint[] {
  const map = new Map<string, { amount: number; count: number }>();
  for (const row of rawPoints) {
    map.set(row.bucket_date, {
      amount: Number(row.total_amount),
      count: Number(row.expense_count),
    });
  }

  if (!range.startDate || !range.endDate) {
    return rawPoints.map((row) => {
      const parsed = parseISO(row.bucket_date);
      return {
        date: row.bucket_date,
        label: format(parsed, "MMM yyyy"),
        amount: Number(row.total_amount),
        count: Number(row.expense_count),
      };
    });
  }

  const start = parseISO(range.startDate);
  const end = parseISO(range.endDate);

  let intervals: Date[];
  if (range.granularity === "month") {
    intervals = eachMonthOfInterval({ start, end });
  } else if (range.granularity === "week") {
    intervals = eachWeekOfInterval({ start, end }, { weekStartsOn: 1 });
  } else {
    intervals = eachDayOfInterval({ start, end });
  }

  return intervals.map((dt) => {
    const key =
      range.granularity === "month"
        ? format(startOfMonth(dt), "yyyy-MM-dd")
        : range.granularity === "week"
          ? format(startOfWeek(dt, { weekStartsOn: 1 }), "yyyy-MM-dd")
          : format(dt, "yyyy-MM-dd");

    const entry = map.get(key);
    const label =
      range.granularity === "month"
        ? format(dt, "MMM yy")
        : format(dt, "MMM d");

    return {
      date: key,
      label,
      amount: entry?.amount ?? 0,
      count: entry?.count ?? 0,
    };
  });
}

const ACTIVITY_LABELS: Record<string, string> = {
  receipt_uploaded: "Receipt uploaded",
  extraction_started: "Extraction started",
  extraction_completed: "Extraction completed",
  extraction_failed: "Extraction failed",
  expense_updated: "Expense updated",
  expense_verified: "Expense verified",
  duplicate_detected: "Duplicate receipt flagged",
  report_created: "Expense report created",
  report_finalized: "Expense report finalized",
  report_exported: "Expense report exported",
};

export function formatActivityLabel(action: string, entityType: string): string {
  if (ACTIVITY_LABELS[action]) {
    return ACTIVITY_LABELS[action];
  }
  const cleanAction = action.replaceAll("_", " ");
  const cleanEntity = entityType.replaceAll("_", " ");
  return `${cleanEntity}: ${cleanAction}`;
}
