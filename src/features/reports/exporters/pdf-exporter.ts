import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { CanonicalReportData } from "../types/report.types";
import { formatIsoPeriod, formatPdfMoney } from "../utils/report-formatting";

export interface PdfExportResult {
  buffer: Buffer;
  byteLength: number;
  durationMs: number;
  pageCount: number;
}

const EMERALD: [number, number, number] = [5, 150, 105];
const DEEP_FOREST: [number, number, number] = [6, 78, 59];
const CHARCOAL: [number, number, number] = [17, 24, 39];
const MUTED: [number, number, number] = [100, 116, 139];
const BORDER: [number, number, number] = [226, 232, 240];
const SURFACE_ALT: [number, number, number] = [248, 250, 252];

function getLastTableY(doc: jsPDF, fallbackY: number): number {
  const withTable = doc as unknown as {
    lastAutoTable?: { finalY?: number };
  };
  return withTable.lastAutoTable?.finalY ?? fallbackY;
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 56) {
    doc.addPage();
    return 48;
  }
  return currentY;
}

export async function generateReportPdf(
  report: CanonicalReportData
): Promise<PdfExportResult> {
  const startedAt = Date.now();
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;
  const generatedIso = new Date().toISOString().slice(0, 10);

  // Top Header Band
  doc.setFillColor(...DEEP_FOREST);
  doc.rect(0, 0, pageWidth, 84, "F");

  // Brand mark (minimal ledger icon)
  doc.setFillColor(...EMERALD);
  doc.roundedRect(marginX, 22, 26, 26, 4, 4, "F");
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(1.5);
  doc.line(marginX + 6, 31, marginX + 20, 31);
  doc.line(marginX + 6, 36, marginX + 16, 36);
  doc.line(marginX + 6, 41, marginX + 18, 41);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("LedgerIQ", marginX + 34, 34);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(209, 250, 229);
  doc.text("Intelligence behind every expense", marginX + 34, 46);

  // Report Reference & Status on right
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(report.reportNumber, pageWidth - marginX, 33, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const statusLabel =
    report.status === "draft"
      ? "DRAFT PREVIEW"
      : report.status.toUpperCase();
  doc.text(`STATUS: ${statusLabel}`, pageWidth - marginX, 47, {
    align: "right",
  });

  // Report Title
  let y = 108;
  doc.setTextColor(...CHARCOAL);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(report.reportName, contentWidth);
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 19;

  if (report.description) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    const descLines = doc.splitTextToSize(report.description, contentWidth);
    doc.text(descLines, marginX, y);
    y += descLines.length * 12 + 4;
  }

  // Metadata Box
  y += 4;
  const metaRows: [string, string][] = [
    ["Prepared By", report.preparedBy.email ? `${report.preparedBy.name} (${report.preparedBy.email})` : report.preparedBy.name],
    ["Reporting Period", formatIsoPeriod(report.periodStart, report.periodEnd)],
    ["Currency", report.currency],
    ["Finalized Date", report.finalizedAt ? report.finalizedAt.slice(0, 10) : "Draft (Not Finalized)"],
    ["Export Generated", generatedIso],
  ];
  if (report.businessName) {
    metaRows.splice(1, 0, ["Business / Project", report.businessName]);
  }
  if (report.preparedFor) {
    metaRows.splice(1, 0, ["Prepared For", report.preparedFor]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: { top: 3, bottom: 3, left: 6, right: 6 },
      textColor: CHARCOAL,
    },
    columnStyles: {
      0: { fontStyle: "bold", textColor: MUTED, cellWidth: 120 },
      1: { cellWidth: contentWidth - 120 },
    },
    body: metaRows,
  });
  y = getLastTableY(doc, y) + 14;

  // Cover Financial Summary
  if (report.config.includeCoverSummary) {
    y = ensureSpace(doc, y, 80);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...CHARCOAL);
    doc.text("Financial Overview", marginX, y);
    y += 8;

    const summaryBody = [
      [
        String(report.totals.expenseCount),
        formatPdfMoney(report.totals.grossExpenseAmount, report.currency),
        report.totals.refundCount > 0
          ? `-${formatPdfMoney(report.totals.refundAmount, report.currency)} (${report.totals.refundCount})`
          : formatPdfMoney(0, report.currency),
        formatPdfMoney(report.totals.netExpenseAmount, report.currency),
        formatPdfMoney(report.totals.knownTaxAmount, report.currency),
      ],
    ];

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [
        [
          "Expenses",
          "Gross Expenses",
          "Refunds / Credits",
          "Net Total",
          "Known Tax",
        ],
      ],
      body: summaryBody,
      headStyles: {
        fillColor: SURFACE_ALT,
        textColor: MUTED,
        fontStyle: "bold",
        fontSize: 8,
        lineColor: BORDER,
        lineWidth: 0.5,
      },
      bodyStyles: {
        fontSize: 9.5,
        fontStyle: "bold",
        textColor: CHARCOAL,
        lineColor: BORDER,
        lineWidth: 0.5,
      },
      styles: {
        halign: "right",
        cellPadding: 7,
      },
      columnStyles: {
        0: { halign: "left" },
      },
    });
    y = getLastTableY(doc, y) + 6;

    if (report.totals.expensesWithMissingTax > 0) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.8);
      doc.setTextColor(...MUTED);
      doc.text(
        `Note: ${report.totals.expensesWithMissingTax} expense(s) do not have tax amounts recorded; Known Tax reflects recorded taxes only.`,
        marginX,
        y + 6
      );
      y += 14;
    } else {
      y += 8;
    }
  }

  // Detailed Expense Table
  if (report.config.includeExpenseTable) {
    y = ensureSpace(doc, y, 70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...CHARCOAL);
    doc.text("Expense Details", marginX, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: 50 },
      showHead: "everyPage",
      head: [
        [
          "#",
          "Date",
          "Merchant",
          "Category",
          "Receipt #",
          "Payment",
          "Tax",
          "Amount",
        ],
      ],
      body: report.expenses.map((exp, idx) => [
        String(idx + 1),
        exp.transactionDate || "—",
        exp.merchantName,
        exp.categoryName,
        exp.receiptNumber || "—",
        exp.paymentMethod || "—",
        exp.taxStatus === "missing"
          ? "N/A"
          : formatPdfMoney(exp.taxAmount, report.currency),
        formatPdfMoney(exp.totalAmount, report.currency),
      ]),
      headStyles: {
        fillColor: DEEP_FOREST,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
      },
      alternateRowStyles: {
        fillColor: SURFACE_ALT,
      },
      styles: {
        fontSize: 8,
        textColor: CHARCOAL,
        cellPadding: 5,
        overflow: "linebreak",
      },
      columnStyles: {
        0: { cellWidth: 22, halign: "right" },
        1: { cellWidth: 56 },
        2: { cellWidth: 102 },
        3: { cellWidth: 74 },
        4: { cellWidth: 56 },
        5: { cellWidth: 54 },
        6: { cellWidth: 64, halign: "right" },
        7: { cellWidth: 77, halign: "right", fontStyle: "bold" },
      },
    });
    y = getLastTableY(doc, y) + 16;
  }

  // Category Breakdown
  if (
    report.config.includeCategoryBreakdown &&
    report.categoryBreakdown.length > 0
  ) {
    y = ensureSpace(doc, y, 70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...CHARCOAL);
    doc.text("Category Breakdown", marginX, y);
    y += 8;

    const showShare = !report.totals.hasAnyNegativeOrRefund;
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: 50 },
      showHead: "everyPage",
      head: [
        showShare
          ? ["Category", "Count", "Net Amount", "Share"]
          : ["Category", "Count", "Net Amount"],
      ],
      body: report.categoryBreakdown.map((cat) =>
        showShare
          ? [
              cat.categoryName,
              String(cat.expenseCount),
              formatPdfMoney(cat.netAmount, report.currency),
              cat.sharePercent !== null ? `${cat.sharePercent.toFixed(1)}%` : "—",
            ]
          : [
              cat.categoryName,
              String(cat.expenseCount),
              formatPdfMoney(cat.netAmount, report.currency),
            ]
      ),
      headStyles: {
        fillColor: SURFACE_ALT,
        textColor: CHARCOAL,
        fontStyle: "bold",
        fontSize: 8,
        lineColor: BORDER,
        lineWidth: 0.5,
      },
      styles: { fontSize: 8, textColor: CHARCOAL, cellPadding: 5 },
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right", fontStyle: "bold" },
        ...(showShare ? { 3: { halign: "right" } } : {}),
      },
    });
    y = getLastTableY(doc, y) + 16;
  }

  // Payment Method Summary
  if (
    report.config.includePaymentMethodSummary &&
    report.paymentMethodBreakdown.length > 0
  ) {
    y = ensureSpace(doc, y, 70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...CHARCOAL);
    doc.text("Payment Method Summary", marginX, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: 50 },
      showHead: "everyPage",
      head: [["Payment Method", "Count", "Net Amount"]],
      body: report.paymentMethodBreakdown.map((pm) => [
        pm.paymentMethod,
        String(pm.expenseCount),
        formatPdfMoney(pm.netAmount, report.currency),
      ]),
      headStyles: {
        fillColor: SURFACE_ALT,
        textColor: CHARCOAL,
        fontStyle: "bold",
        fontSize: 8,
        lineColor: BORDER,
        lineWidth: 0.5,
      },
      styles: { fontSize: 8, textColor: CHARCOAL, cellPadding: 5 },
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right", fontStyle: "bold" },
      },
    });
    y = getLastTableY(doc, y) + 16;
  }

  // Tax Summary
  if (report.config.includeTaxSummary && report.taxSummary.length > 0) {
    y = ensureSpace(doc, y, 70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...CHARCOAL);
    doc.text("Tax Summary", marginX, y);
    y += 8;

    const hasGst = report.taxSummary.some(
      (t) => t.cgst !== null || t.sgst !== null || t.igst !== null
    );

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: 50 },
      showHead: "everyPage",
      head: [
        hasGst
          ? ["Date", "Merchant", "Status", "CGST", "SGST", "IGST", "Total Tax"]
          : ["Date", "Merchant", "Receipt #", "Tax Status", "Recorded Tax"],
      ],
      body: report.taxSummary.map((t) =>
        hasGst
          ? [
              t.transactionDate || "—",
              t.merchantName,
              t.taxStatus,
              t.cgst !== null ? formatPdfMoney(t.cgst, report.currency) : "—",
              t.sgst !== null ? formatPdfMoney(t.sgst, report.currency) : "—",
              t.igst !== null ? formatPdfMoney(t.igst, report.currency) : "—",
              t.taxStatus === "missing"
                ? "Not recorded"
                : formatPdfMoney(t.taxAmount, report.currency),
            ]
          : [
              t.transactionDate || "—",
              t.merchantName,
              t.receiptNumber || "—",
              t.taxStatus === "missing"
                ? "Not recorded"
                : t.taxStatus === "zero"
                  ? "Zero / Tax-free"
                  : "Recorded",
              t.taxStatus === "missing"
                ? "N/A"
                : formatPdfMoney(t.taxAmount, report.currency),
            ]
      ),
      headStyles: {
        fillColor: SURFACE_ALT,
        textColor: CHARCOAL,
        fontStyle: "bold",
        fontSize: 8,
        lineColor: BORDER,
        lineWidth: 0.5,
      },
      styles: { fontSize: 7.8, textColor: CHARCOAL, cellPadding: 4.5 },
      columnStyles: hasGst
        ? {
            3: { halign: "right" },
            4: { halign: "right" },
            5: { halign: "right" },
            6: { halign: "right", fontStyle: "bold" },
          }
        : {
            4: { halign: "right", fontStyle: "bold" },
          },
    });
    y = getLastTableY(doc, y) + 16;
  }

  // Optional Line Items
  if (report.config.includeLineItems) {
    const lineRows = report.expenses.flatMap((exp) =>
      exp.lineItems.map((li) => [
        exp.transactionDate || "—",
        exp.merchantName,
        li.itemName,
        li.quantity !== null ? String(li.quantity) : "—",
        li.unitPrice !== null
          ? formatPdfMoney(li.unitPrice, report.currency)
          : "—",
        li.totalPrice !== null
          ? formatPdfMoney(li.totalPrice, report.currency)
          : "—",
      ])
    );

    if (lineRows.length > 0) {
      y = ensureSpace(doc, y, 70);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...CHARCOAL);
      doc.text("Itemized Line Items", marginX, y);
      y += 8;

      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX, bottom: 50 },
        showHead: "everyPage",
        head: [["Date", "Merchant", "Item", "Qty", "Unit Price", "Total"]],
        body: lineRows,
        headStyles: {
          fillColor: SURFACE_ALT,
          textColor: CHARCOAL,
          fontStyle: "bold",
          fontSize: 8,
        },
        styles: { fontSize: 7.8, textColor: CHARCOAL, cellPadding: 4.5 },
        columnStyles: {
          3: { halign: "right" },
          4: { halign: "right" },
          5: { halign: "right", fontStyle: "bold" },
        },
      });
      y = getLastTableY(doc, y) + 16;
    }
  }

  // Receipt Reference Appendix
  if (
    report.config.includeReceiptAppendix &&
    report.receiptReferences.length > 0
  ) {
    y = ensureSpace(doc, y, 70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...CHARCOAL);
    doc.text("Receipt Reference Appendix", marginX, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: 50 },
      showHead: "everyPage",
      head: [
        [
          "Receipt ID",
          "Original Filename",
          "Pages",
          "Associated Expense",
          "Amount",
        ],
      ],
      body: report.receiptReferences.map((ref) => [
        ref.receiptId.slice(0, 8),
        ref.originalFilename,
        ref.pageCount ? String(ref.pageCount) : "1",
        `${ref.merchantName} (${ref.transactionDate})`,
        formatPdfMoney(ref.totalAmount, report.currency),
      ]),
      headStyles: {
        fillColor: SURFACE_ALT,
        textColor: CHARCOAL,
        fontStyle: "bold",
        fontSize: 8,
      },
      styles: { fontSize: 7.8, textColor: CHARCOAL, cellPadding: 4.5 },
      columnStyles: {
        2: { halign: "right" },
        4: { halign: "right", fontStyle: "bold" },
      },
    });
    y = getLastTableY(doc, y) + 16;
  }

  // Optional Notes
  if (report.config.includeNotes) {
    const noted = report.expenses.filter((e) => e.notes && e.notes.trim());
    if (noted.length > 0) {
      y = ensureSpace(doc, y, 60);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...CHARCOAL);
      doc.text("Verification Notes", marginX, y);
      y += 8;

      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX, bottom: 50 },
        showHead: "everyPage",
        head: [["Date", "Merchant", "Notes"]],
        body: noted.map((e) => [
          e.transactionDate || "—",
          e.merchantName,
          e.notes ?? "",
        ]),
        headStyles: {
          fillColor: SURFACE_ALT,
          textColor: CHARCOAL,
          fontStyle: "bold",
          fontSize: 8,
        },
        styles: { fontSize: 8, textColor: CHARCOAL, cellPadding: 5 },
      });
    }
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 34, pageWidth - marginX, pageHeight - 34);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      `${report.reportNumber} • LedgerIQ User-Verified Expense Summary`,
      marginX,
      pageHeight - 20
    );
    doc.text(
      `Page ${i} of ${pageCount}`,
      pageWidth - marginX,
      pageHeight - 20,
      { align: "right" }
    );
  }

  const arrayBuffer = doc.output("arraybuffer");
  const buffer = Buffer.from(arrayBuffer);
  return {
    buffer,
    byteLength: buffer.byteLength,
    durationMs: Date.now() - startedAt,
    pageCount,
  };
}
