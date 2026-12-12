export type ReportExportExtension = "pdf" | "xlsx" | "csv";

/**
 * Sanitizes report reference or title fragments into safe ASCII filenames,
 * preventing path traversal, directory separators, and header injection.
 */
export function sanitizeFilenameSegment(input: string, fallback = "report"): string {
  const cleaned = input
    .replace(/[\r\n\0/\\:*?"<>|]+/g, "-")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 80);

  return cleaned || fallback;
}

export function buildReportDownloadFilename(
  reportNumber: string,
  extension: ReportExportExtension
): string {
  const safeRef = sanitizeFilenameSegment(reportNumber, "LIQ-REPORT");
  return `LedgerIQ_Expense_Report_${safeRef}.${extension}`;
}
