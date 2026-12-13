import "server-only";

import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  formatCsvCell,
  sanitizeSpreadsheetText,
} from "@/features/reports/utils/spreadsheet-sanitization";
import { formatPdfMoney } from "@/features/reports/utils/report-formatting";
import type { AnalyticsBundle } from "../types/analytics.types";

export function generateAnalyticsCsv(bundle: AnalyticsBundle): {
  buffer: Buffer;
  contentType: string;
  filename: string;
} {
  const { overview, categories, merchants, filters } = bundle;
  const lines: string[] = [];

  lines.push(
    [
      "LedgerIQ Financial Analytics Summary (Not a Finalized Expense Report)",
      `Currency: ${overview.currency}`,
      `Period: ${filters.startDate ?? "All time"} to ${filters.endDate ?? "Present"}`,
      `Generated: ${new Date().toISOString()}`,
    ]
      .map((v) => formatCsvCell(v))
      .join(",")
  );
  lines.push("");

  lines.push(
    ["Metric", "Value", "Currency"]
      .map((h) => formatCsvCell(h))
      .join(",")
  );
  lines.push(
    [
      formatCsvCell("Gross Verified Spending"),
      formatCsvCell(overview.totalSpending, { numeric: true }),
      formatCsvCell(overview.currency),
    ].join(",")
  );
  lines.push(
    [
      formatCsvCell("Refunds / Credits"),
      formatCsvCell(overview.refundTotal, { numeric: true }),
      formatCsvCell(overview.currency),
    ].join(",")
  );
  lines.push(
    [
      formatCsvCell("Net Verified Spending"),
      formatCsvCell(overview.netSpending, { numeric: true }),
      formatCsvCell(overview.currency),
    ].join(",")
  );
  lines.push(
    [
      formatCsvCell("Known Recorded Tax"),
      formatCsvCell(overview.knownRecordedTax, { numeric: true }),
      formatCsvCell(overview.currency),
    ].join(",")
  );
  lines.push("");

  lines.push(
    ["Category", "Transactions", "Gross", "Refunds", "Net", "Share %"]
      .map((h) => formatCsvCell(h))
      .join(",")
  );
  for (const cat of categories) {
    lines.push(
      [
        formatCsvCell(cat.categoryName),
        formatCsvCell(cat.transactionCount, { numeric: true }),
        formatCsvCell(cat.grossSpending, { numeric: true }),
        formatCsvCell(cat.refundAmount, { numeric: true }),
        formatCsvCell(cat.netSpending, { numeric: true }),
        formatCsvCell(cat.sharePercent, { numeric: true }),
      ].join(",")
    );
  }
  lines.push("");

  lines.push(
    ["Merchant", "Transactions", "Total Spending", "Average", "First Date", "Last Date"]
      .map((h) => formatCsvCell(h))
      .join(",")
  );
  for (const m of merchants) {
    lines.push(
      [
        formatCsvCell(m.displayName),
        formatCsvCell(m.transactionCount, { numeric: true }),
        formatCsvCell(m.totalSpending, { numeric: true }),
        formatCsvCell(m.averageAmount, { numeric: true }),
        formatCsvCell(m.firstDate),
        formatCsvCell(m.lastDate),
      ].join(",")
    );
  }

  const content = `${lines.join("\r\n")}\r\n`;
  return {
    buffer: Buffer.from(content, "utf-8"),
    contentType: "text/csv; charset=utf-8",
    filename: `LedgerIQ_Analytics_${overview.currency}.csv`,
  };
}

export async function generateAnalyticsExcel(bundle: AnalyticsBundle): Promise<{
  buffer: Buffer;
  contentType: string;
  filename: string;
}> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "LedgerIQ";
  wb.created = new Date();

  const summary = wb.addWorksheet("Overview");
  summary.columns = [
    { key: "metric", width: 32 },
    { key: "value", width: 24 },
  ];
  summary.addRow([
    "LedgerIQ Financial Analytics Summary",
    `${bundle.overview.currency} (${bundle.filters.startDate ?? "All time"} - ${bundle.filters.endDate ?? "Present"})`,
  ]);
  summary.addRow(["Inclusion Rule", "Verified expenses only (excludes drafts, rejected, duplicates)"]);
  summary.addRow(["Transaction Count", bundle.overview.transactionCount]);
  summary.addRow(["Gross Spending", bundle.overview.totalSpending]);
  summary.addRow(["Refunds", bundle.overview.refundTotal]);
  summary.addRow(["Net Spending", bundle.overview.netSpending]);
  summary.addRow(["Known Recorded Tax", bundle.overview.knownRecordedTax]);

  const catSheet = wb.addWorksheet("Categories", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  catSheet.columns = [
    { header: "Category", key: "name", width: 28 },
    { header: "Transactions", key: "count", width: 14 },
    { header: "Gross", key: "gross", width: 16 },
    { header: "Refunds", key: "refunds", width: 16 },
    { header: "Net", key: "net", width: 16 },
  ];
  for (const c of bundle.categories) {
    catSheet.addRow({
      name: sanitizeSpreadsheetText(c.categoryName),
      count: c.transactionCount,
      gross: c.grossSpending,
      refunds: c.refundAmount,
      net: c.netSpending,
    });
  }

  const merchSheet = wb.addWorksheet("Merchants", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  merchSheet.columns = [
    { header: "Merchant", key: "name", width: 30 },
    { header: "Transactions", key: "count", width: 14 },
    { header: "Total Spending", key: "total", width: 18 },
    { header: "Average", key: "avg", width: 16 },
    { header: "Last Date", key: "last", width: 14 },
  ];
  for (const m of bundle.merchants) {
    merchSheet.addRow({
      name: sanitizeSpreadsheetText(m.displayName),
      count: m.transactionCount,
      total: m.totalSpending,
      avg: m.averageAmount,
      last: m.lastDate,
    });
  }

  const raw = await wb.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(raw),
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    filename: `LedgerIQ_Analytics_${bundle.overview.currency}.xlsx`,
  };
}

export async function generateAnalyticsPdf(bundle: AnalyticsBundle): Promise<{
  buffer: Buffer;
  contentType: string;
  filename: string;
}> {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const { overview, categories, merchants, filters } = bundle;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("LedgerIQ — Financial Analytics Summary", 40, 44);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Currency: ${overview.currency} | Period: ${filters.startDate ?? "All time"} to ${filters.endDate ?? "Present"} | Verified expenses only`,
    40,
    62
  );

  autoTable(doc, {
    startY: 78,
    margin: { left: 40, right: 40 },
    head: [["Transactions", "Gross Spending", "Refunds", "Net Spending", "Known Tax"]],
    body: [
      [
        String(overview.transactionCount),
        formatPdfMoney(overview.totalSpending, overview.currency),
        formatPdfMoney(overview.refundTotal, overview.currency),
        formatPdfMoney(overview.netSpending, overview.currency),
        formatPdfMoney(overview.knownRecordedTax, overview.currency),
      ],
    ],
  });

  const lastY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 140;

  autoTable(doc, {
    startY: lastY + 18,
    margin: { left: 40, right: 40 },
    head: [["Category", "Count", "Net Spending"]],
    body: categories.map((c) => [
      c.categoryName,
      String(c.transactionCount),
      formatPdfMoney(c.netSpending, overview.currency),
    ]),
  });

  const lastY2 =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 260;

  if (merchants.length > 0) {
    autoTable(doc, {
      startY: lastY2 + 18,
      margin: { left: 40, right: 40 },
      head: [["Top Merchants", "Count", "Total Spending", "Average"]],
      body: merchants.slice(0, 15).map((m) => [
        m.displayName,
        String(m.transactionCount),
        formatPdfMoney(m.totalSpending, overview.currency),
        formatPdfMoney(m.averageAmount, overview.currency),
      ]),
    });
  }

  return {
    buffer: Buffer.from(doc.output("arraybuffer")),
    contentType: "application/pdf",
    filename: `LedgerIQ_Analytics_${overview.currency}.pdf`,
  };
}
