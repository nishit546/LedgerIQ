import ExcelJS from "exceljs";
import type { CanonicalReportData } from "../types/report.types";
import { formatIsoPeriod } from "../utils/report-formatting";
import { sanitizeSpreadsheetText } from "../utils/spreadsheet-sanitization";

export interface ExcelExportResult {
  buffer: Buffer;
  byteLength: number;
  durationMs: number;
  sheetNames: string[];
}

const EXCEL_SAFE_MAX_ABS = 9_999_999_999_999; // 1e13 - 1 (well within IEEE-754 15-digit safe precision)
const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF064E3B" },
};
const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFFFFFFF" },
  size: 10,
};

function toSafeExcelMoney(
  val: number | null | undefined,
  currency: string
): { value: number | string | null; numFmt?: string } {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return { value: null };
  }
  if (Math.abs(val) > EXCEL_SAFE_MAX_ABS) {
    // Preserve high-magnitude value as literal text to avoid IEEE-754 precision loss
    return { value: `${currency} ${val.toFixed(2)}` };
  }
  return {
    value: val,
    numFmt: `"${currency.replace(/"/g, "")} "#,##0.00;-"${currency.replace(/"/g, "")} "#,##0.00`,
  };
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: "middle" };
  });
}

export async function generateReportExcel(
  report: CanonicalReportData
): Promise<ExcelExportResult> {
  const startedAt = Date.now();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "LedgerIQ";
  workbook.created = new Date();

  const sheetNames: string[] = [];

  // Sheet 1 — Summary
  const summarySheet = workbook.addWorksheet("Summary");
  sheetNames.push("Summary");
  summarySheet.columns = [
    { key: "label", width: 28 },
    { key: "value", width: 46 },
  ];

  const titleRow = summarySheet.addRow(["LedgerIQ Expense Report", report.reportNumber]);
  titleRow.font = { bold: true, size: 14, color: { argb: "FF064E3B" } };
  summarySheet.addRow([]);

  const metaPairs: Array<[string, string | number]> = [
    ["Report Name", sanitizeSpreadsheetText(report.reportName)],
    ["Report Reference", sanitizeSpreadsheetText(report.reportNumber)],
    ["Status", report.status.toUpperCase()],
    ["Reporting Period", formatIsoPeriod(report.periodStart, report.periodEnd)],
    ["Currency", report.currency],
    ["Prepared By", sanitizeSpreadsheetText(report.preparedBy.name)],
    ["Prepared For", sanitizeSpreadsheetText(report.preparedFor) || "—"],
    ["Business / Project", sanitizeSpreadsheetText(report.businessName) || "—"],
    ["Finalization Date", report.finalizedAt ? report.finalizedAt.slice(0, 10) : "Draft"],
    ["Total Expense Count", report.totals.expenseCount],
  ];

  for (const [label, val] of metaPairs) {
    const r = summarySheet.addRow([label, val]);
    r.getCell(1).font = { bold: true, color: { argb: "FF475569" } };
  }

  summarySheet.addRow([]);
  const finPairs: Array<[string, number]> = [
    ["Gross Expenses", report.totals.grossExpenseAmount],
    ["Refunds / Credits", report.totals.refundAmount],
    ["Net Expenses", report.totals.netExpenseAmount],
    ["Known Recorded Tax", report.totals.knownTaxAmount],
  ];
  for (const [label, num] of finPairs) {
    const safe = toSafeExcelMoney(num, report.currency);
    const r = summarySheet.addRow([label, safe.value]);
    r.getCell(1).font = { bold: true, color: { argb: "FF0F172A" } };
    if (safe.numFmt) r.getCell(2).numFmt = safe.numFmt;
    r.getCell(2).font = { bold: true };
    r.getCell(2).alignment = { horizontal: "right" };
  }

  // Sheet 2 — Expenses
  const expensesSheet = workbook.addWorksheet("Expenses", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheetNames.push("Expenses");
  expensesSheet.columns = [
    { header: "Serial #", key: "serial", width: 10 },
    { header: "Transaction Date", key: "date", width: 15 },
    { header: "Merchant", key: "merchant", width: 28 },
    { header: "Receipt #", key: "receiptNo", width: 16 },
    { header: "Category", key: "category", width: 20 },
    { header: "Description", key: "description", width: 28 },
    { header: "Payment Method", key: "paymentMethod", width: 18 },
    { header: "Currency", key: "currency", width: 10 },
    { header: "Subtotal", key: "subtotal", width: 15 },
    { header: "Tax", key: "tax", width: 14 },
    { header: "Discount", key: "discount", width: 14 },
    { header: "Total Amount", key: "total", width: 16 },
    { header: "Status", key: "status", width: 14 },
    { header: "Receipt Reference", key: "receiptRef", width: 24 },
  ];
  styleHeaderRow(expensesSheet.getRow(1));
  expensesSheet.autoFilter = {
    from: "A1",
    to: "N1",
  };

  report.expenses.forEach((exp, idx) => {
    const subSafe = toSafeExcelMoney(exp.subtotal, report.currency);
    const taxSafe = toSafeExcelMoney(exp.taxAmount, report.currency);
    const discSafe = toSafeExcelMoney(exp.discountAmount, report.currency);
    const totSafe = toSafeExcelMoney(exp.totalAmount, report.currency);

    const row = expensesSheet.addRow({
      serial: idx + 1,
      date: exp.transactionDate || "",
      merchant: sanitizeSpreadsheetText(exp.merchantName),
      receiptNo: sanitizeSpreadsheetText(exp.receiptNumber),
      category: sanitizeSpreadsheetText(exp.categoryName),
      description: sanitizeSpreadsheetText(exp.description),
      paymentMethod: sanitizeSpreadsheetText(exp.paymentMethod),
      currency: exp.currency,
      subtotal: subSafe.value,
      tax: taxSafe.value,
      discount: discSafe.value,
      total: totSafe.value,
      status: exp.verificationStatus,
      receiptRef: sanitizeSpreadsheetText(exp.receiptFilename),
    });

    if (subSafe.numFmt) row.getCell("subtotal").numFmt = subSafe.numFmt;
    if (taxSafe.numFmt) row.getCell("tax").numFmt = taxSafe.numFmt;
    if (discSafe.numFmt) row.getCell("discount").numFmt = discSafe.numFmt;
    if (totSafe.numFmt) row.getCell("total").numFmt = totSafe.numFmt;
    row.getCell("total").font = { bold: true };
    row.getCell("merchant").alignment = { wrapText: true };
    row.getCell("description").alignment = { wrapText: true };
  });

  // Sheet 3 — Categories
  if (
    report.config.includeCategoryBreakdown &&
    report.categoryBreakdown.length > 0
  ) {
    const catSheet = workbook.addWorksheet("Categories", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheetNames.push("Categories");
    const showShare = !report.totals.hasAnyNegativeOrRefund;
    catSheet.columns = showShare
      ? [
          { header: "Category", key: "category", width: 28 },
          { header: "Expense Count", key: "count", width: 16 },
          { header: "Net Amount", key: "amount", width: 18 },
          { header: "Share (%)", key: "share", width: 14 },
        ]
      : [
          { header: "Category", key: "category", width: 28 },
          { header: "Expense Count", key: "count", width: 16 },
          { header: "Net Amount", key: "amount", width: 18 },
        ];
    styleHeaderRow(catSheet.getRow(1));

    for (const cat of report.categoryBreakdown) {
      const amtSafe = toSafeExcelMoney(cat.netAmount, report.currency);
      const r = catSheet.addRow({
        category: sanitizeSpreadsheetText(cat.categoryName),
        count: cat.expenseCount,
        amount: amtSafe.value,
        ...(showShare ? { share: cat.sharePercent ?? null } : {}),
      });
      if (amtSafe.numFmt) r.getCell("amount").numFmt = amtSafe.numFmt;
      if (showShare) r.getCell("share").numFmt = '0.0"%"';
    }
  }

  // Sheet 4 — Tax Summary
  if (report.config.includeTaxSummary && report.taxSummary.length > 0) {
    const taxSheet = workbook.addWorksheet("Tax Summary", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheetNames.push("Tax Summary");
    taxSheet.columns = [
      { header: "Date", key: "date", width: 15 },
      { header: "Merchant", key: "merchant", width: 28 },
      { header: "Receipt #", key: "receiptNo", width: 16 },
      { header: "Tax Status", key: "status", width: 16 },
      { header: "CGST", key: "cgst", width: 14 },
      { header: "SGST", key: "sgst", width: 14 },
      { header: "IGST", key: "igst", width: 14 },
      { header: "Recorded Tax", key: "tax", width: 16 },
    ];
    styleHeaderRow(taxSheet.getRow(1));

    for (const t of report.taxSummary) {
      const cgstSafe = toSafeExcelMoney(t.cgst, report.currency);
      const sgstSafe = toSafeExcelMoney(t.sgst, report.currency);
      const igstSafe = toSafeExcelMoney(t.igst, report.currency);
      const taxSafe = toSafeExcelMoney(t.taxAmount, report.currency);

      const r = taxSheet.addRow({
        date: t.transactionDate || "",
        merchant: sanitizeSpreadsheetText(t.merchantName),
        receiptNo: sanitizeSpreadsheetText(t.receiptNumber),
        status: t.taxStatus,
        cgst: cgstSafe.value,
        sgst: sgstSafe.value,
        igst: igstSafe.value,
        tax: taxSafe.value,
      });
      if (cgstSafe.numFmt) r.getCell("cgst").numFmt = cgstSafe.numFmt;
      if (sgstSafe.numFmt) r.getCell("sgst").numFmt = sgstSafe.numFmt;
      if (igstSafe.numFmt) r.getCell("igst").numFmt = igstSafe.numFmt;
      if (taxSafe.numFmt) r.getCell("tax").numFmt = taxSafe.numFmt;
    }
  }

  // Sheet 5 — Line Items (only if enabled & non-empty)
  if (report.config.includeLineItems) {
    const allItems = report.expenses.flatMap((exp) =>
      exp.lineItems.map((li) => ({ exp, li }))
    );
    if (allItems.length > 0) {
      const liSheet = workbook.addWorksheet("Line Items", {
        views: [{ state: "frozen", ySplit: 1 }],
      });
      sheetNames.push("Line Items");
      liSheet.columns = [
        { header: "Date", key: "date", width: 15 },
        { header: "Merchant", key: "merchant", width: 26 },
        { header: "Item Name", key: "itemName", width: 32 },
        { header: "Quantity", key: "qty", width: 12 },
        { header: "Unit Price", key: "unitPrice", width: 15 },
        { header: "Total Price", key: "totalPrice", width: 15 },
      ];
      styleHeaderRow(liSheet.getRow(1));

      for (const { exp, li } of allItems) {
        const uSafe = toSafeExcelMoney(li.unitPrice, report.currency);
        const tSafe = toSafeExcelMoney(li.totalPrice, report.currency);
        const r = liSheet.addRow({
          date: exp.transactionDate || "",
          merchant: sanitizeSpreadsheetText(exp.merchantName),
          itemName: sanitizeSpreadsheetText(li.itemName),
          qty: li.quantity,
          unitPrice: uSafe.value,
          totalPrice: tSafe.value,
        });
        if (uSafe.numFmt) r.getCell("unitPrice").numFmt = uSafe.numFmt;
        if (tSafe.numFmt) r.getCell("totalPrice").numFmt = tSafe.numFmt;
      }
    }
  }

  // Sheet 6 — Receipt References (only if enabled & non-empty)
  if (
    report.config.includeReceiptAppendix &&
    report.receiptReferences.length > 0
  ) {
    const recSheet = workbook.addWorksheet("Receipt References", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheetNames.push("Receipt References");
    recSheet.columns = [
      { header: "Receipt ID", key: "receiptId", width: 38 },
      { header: "Original Filename", key: "filename", width: 32 },
      { header: "Pages", key: "pages", width: 10 },
      { header: "Merchant", key: "merchant", width: 28 },
      { header: "Date", key: "date", width: 15 },
      { header: "Amount", key: "amount", width: 16 },
    ];
    styleHeaderRow(recSheet.getRow(1));

    for (const ref of report.receiptReferences) {
      const amtSafe = toSafeExcelMoney(ref.totalAmount, report.currency);
      const r = recSheet.addRow({
        receiptId: ref.receiptId,
        filename: sanitizeSpreadsheetText(ref.originalFilename),
        pages: ref.pageCount ?? 1,
        merchant: sanitizeSpreadsheetText(ref.merchantName),
        date: ref.transactionDate,
        amount: amtSafe.value,
      });
      if (amtSafe.numFmt) r.getCell("amount").numFmt = amtSafe.numFmt;
    }
  }

  const raw = await workbook.xlsx.writeBuffer();
  const buffer = Buffer.from(raw);
  return {
    buffer,
    byteLength: buffer.byteLength,
    durationMs: Date.now() - startedAt,
    sheetNames,
  };
}
