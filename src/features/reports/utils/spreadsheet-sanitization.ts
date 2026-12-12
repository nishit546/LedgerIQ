const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel DDE & formula execution)
 * for untrusted text fields such as merchant names, descriptions, or notes.
 *
 * Legitimate numeric values (including negative numbers like -125.50) are
 * passed as genuine numbers in Excel or numeric strings in CSV when numeric.
 */
export function sanitizeSpreadsheetText(
  value: string | null | undefined
): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.length === 0) return "";
  if (FORMULA_TRIGGER_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Formats a CSV cell per RFC 4180 with formula-injection protection for text.
 */
export function formatCsvCell(
  value: string | number | null | undefined,
  options: { numeric?: boolean } = {}
): string {
  if (value === null || value === undefined) return "";
  if (options.numeric && typeof value === "number" && Number.isFinite(value)) {
    // Legitimate signed numeric values must not be prefixed with a quote
    return String(value);
  }
  const safe = sanitizeSpreadsheetText(String(value));
  const escaped = safe.replace(/"/g, '""');
  if (/[",\r\n]/.test(escaped)) {
    return `"${escaped}"`;
  }
  return escaped;
}
