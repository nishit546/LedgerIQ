import type { CanonicalReportData } from "../types/report.types";
import { formatCsvCell } from "../utils/spreadsheet-sanitization";

export interface CsvExportResult {
  content: string;
  buffer: Buffer;
  byteLength: number;
  durationMs: number;
}

const CSV_HEADERS = [
  "Report Reference",
  "Expense ID",
  "Transaction Date",
  "Merchant",
  "Category",
  "Receipt Number",
  "Description",
  "Payment Method",
  "Currency",
  "Subtotal",
  "Tax",
  "Discount",
  "Total Amount",
  "Verification Status",
  "Receipt Reference",
];

export function generateReportCsv(
  report: CanonicalReportData
): CsvExportResult {
  const startedAt = Date.now();
  const lines: string[] = [CSV_HEADERS.map((h) => formatCsvCell(h)).join(",")];

  for (const exp of report.expenses) {
    const row = [
      formatCsvCell(report.reportNumber),
      formatCsvCell(exp.expenseId),
      formatCsvCell(exp.transactionDate),
      formatCsvCell(exp.merchantName),
      formatCsvCell(exp.categoryName),
      formatCsvCell(exp.receiptNumber),
      formatCsvCell(exp.description),
      formatCsvCell(exp.paymentMethod),
      formatCsvCell(exp.currency),
      formatCsvCell(exp.subtotal, { numeric: true }),
      formatCsvCell(exp.taxAmount, { numeric: true }),
      formatCsvCell(exp.discountAmount, { numeric: true }),
      formatCsvCell(exp.totalAmount, { numeric: true }),
      formatCsvCell(exp.verificationStatus),
      formatCsvCell(exp.receiptFilename),
    ];
    lines.push(row.join(","));
  }

  const content = `${lines.join("\r\n")}\r\n`;
  const buffer = Buffer.from(content, "utf-8");

  return {
    content,
    buffer,
    byteLength: buffer.byteLength,
    durationMs: Date.now() - startedAt,
  };
}
