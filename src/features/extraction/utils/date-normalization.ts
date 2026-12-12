export interface DateNormalizationResult {
  normalizedDate: string | null;
  ambiguous: boolean;
  originalValue: string | null;
  warning: string | null;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function expandTwoDigitYear(y: number): number {
  return y < 100 ? (y >= 70 ? 1900 + y : 2000 + y) : y;
}

/**
 * Safely normalizes common receipt date formats to YYYY-MM-DD.
 * Preserves ambiguous dates (e.g. 05/06/2026 without regional context) as
 * flagged rather than guessing or substituting upload date.
 */
export function normalizeTransactionDate(
  rawDate: string | null | undefined,
  options: { preferDayFirst?: boolean } = {}
): DateNormalizationResult {
  if (!rawDate || !rawDate.trim()) {
    return {
      normalizedDate: null,
      ambiguous: false,
      originalValue: null,
      warning: null,
    };
  }

  const trimmed = rawDate.trim();

  // 1. ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return {
        normalizedDate: formatIsoDate(year, month, day),
        ambiguous: false,
        originalValue: trimmed,
        warning: null,
      };
    }
  }

  // 2. Named month formats: "18 Nov 2026", "Nov 18, 2026", "18-Nov-26"
  const dayMonthName = /^(\d{1,2})[\s,-]+([A-Za-z]+)[\s,-]+(\d{2,4})$/.exec(trimmed);
  if (dayMonthName) {
    const day = Number(dayMonthName[1]);
    const month = MONTH_MAP[dayMonthName[2].toLowerCase()];
    const year = expandTwoDigitYear(Number(dayMonthName[3]));
    if (month && isValidCalendarDate(year, month, day)) {
      return {
        normalizedDate: formatIsoDate(year, month, day),
        ambiguous: false,
        originalValue: trimmed,
        warning: null,
      };
    }
  }

  const monthNameDay = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{2,4})$/.exec(trimmed);
  if (monthNameDay) {
    const month = MONTH_MAP[monthNameDay[1].toLowerCase()];
    const day = Number(monthNameDay[2]);
    const year = expandTwoDigitYear(Number(monthNameDay[3]));
    if (month && isValidCalendarDate(year, month, day)) {
      return {
        normalizedDate: formatIsoDate(year, month, day),
        ambiguous: false,
        originalValue: trimmed,
        warning: null,
      };
    }
  }

  // 3. Slash/dash numeric: DD/MM/YYYY or MM/DD/YYYY
  const slashMatch = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(trimmed);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const year = expandTwoDigitYear(Number(slashMatch[3]));

    const dmyValid = isValidCalendarDate(year, second, first);
    const mdyValid = isValidCalendarDate(year, first, second);

    if (dmyValid && mdyValid && first !== second) {
      if (options.preferDayFirst) {
        return {
          normalizedDate: formatIsoDate(year, second, first),
          ambiguous: true,
          originalValue: trimmed,
          warning: `Date "${trimmed}" could be DD/MM or MM/DD; interpreted as DD/MM based on document context.`,
        };
      }
      return {
        normalizedDate: null,
        ambiguous: true,
        originalValue: trimmed,
        warning: `Date "${trimmed}" is ambiguous between DD/MM and MM/DD and requires manual verification.`,
      };
    }

    if (dmyValid) {
      return {
        normalizedDate: formatIsoDate(year, second, first),
        ambiguous: false,
        originalValue: trimmed,
        warning: null,
      };
    }

    if (mdyValid) {
      return {
        normalizedDate: formatIsoDate(year, first, second),
        ambiguous: false,
        originalValue: trimmed,
        warning: null,
      };
    }
  }

  return {
    normalizedDate: null,
    ambiguous: true,
    originalValue: trimmed,
    warning: `Transaction date "${trimmed}" could not be parsed cleanly.`,
  };
}
