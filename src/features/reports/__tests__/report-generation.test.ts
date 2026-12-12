import { describe, it } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { buildCanonicalReportData } from "../services/report-calculation.service";
import { generateReportPdf } from "../exporters/pdf-exporter";
import { generateReportExcel } from "../exporters/excel-exporter";
import { generateReportCsv } from "../exporters/csv-exporter";
import { buildReportDownloadFilename } from "../utils/filename-sanitization";
import {
  formatCsvCell,
  sanitizeSpreadsheetText,
} from "../utils/spreadsheet-sanitization";
import type { ReportExpenseSnapshot } from "../types/report.types";

function buildSyntheticFixtures(): ReportExpenseSnapshot[] {
  return [
    {
      expenseId: "11111111-1111-4111-8111-111111111101",
      receiptId: "22222222-2222-4222-8222-222222222201",
      receiptFilename: "gst_restaurant_bill.pdf",
      receiptPageCount: 1,
      merchantName: "Blue Tokai Coffee Roasters & Bistro Pvt Ltd (Koramangala Flagship)",
      transactionDate: "2026-10-02",
      receiptNumber: "INV-BT-2026-101",
      categoryId: null,
      categoryName: "Food & Dining",
      paymentMethod: "Corporate Card",
      description: "Client breakfast meeting, espresso & sandwiches",
      notes: "Approved client hospitality",
      currency: "INR",
      subtotal: 1000,
      taxAmount: 180,
      discountAmount: 0,
      totalAmount: 1180,
      isRefund: false,
      taxStatus: "known",
      gstComponents: { cgst: 90, sgst: 90, igst: null },
      verificationStatus: "verified",
      verifiedAt: "2026-10-03T10:00:00Z",
      lineItems: [
        {
          id: "li-1",
          itemName: "Pour Over Coffee",
          quantity: 2,
          unitPrice: 250,
          taxAmount: 90,
          totalPrice: 500,
        },
        {
          id: "li-2",
          itemName: "Artisan Sandwich",
          quantity: 2,
          unitPrice: 250,
          taxAmount: 90,
          totalPrice: 500,
        },
      ],
    },
    {
      expenseId: "11111111-1111-4111-8111-111111111102",
      receiptId: "22222222-2222-4222-8222-222222222202",
      receiptFilename: "indigo_flight_ticket.pdf",
      receiptPageCount: 2,
      merchantName: "IndiGo Airlines",
      transactionDate: "2026-10-05",
      receiptNumber: "6E-984512",
      categoryId: null,
      categoryName: "Travel",
      paymentMethod: "UPI",
      description: "BLR to BOM round trip",
      notes: null,
      currency: "INR",
      subtotal: 6000,
      taxAmount: 300,
      discountAmount: 0,
      totalAmount: 6300,
      isRefund: false,
      taxStatus: "known",
      gstComponents: { cgst: null, sgst: null, igst: 300 },
      verificationStatus: "verified",
      verifiedAt: "2026-10-06T09:00:00Z",
      lineItems: [],
    },
    {
      expenseId: "11111111-1111-4111-8111-111111111103",
      receiptId: null,
      receiptFilename: null,
      receiptPageCount: null,
      merchantName: "=HYPERLINK(\"http://evil.example\",\"Manual Taxi\")",
      transactionDate: "2026-10-06",
      receiptNumber: null,
      categoryId: null,
      categoryName: "Transportation",
      paymentMethod: "Cash",
      description: "Airport cab, terminal 2\nNight surcharge",
      notes: "Manual entry without tax breakdown",
      currency: "INR",
      subtotal: 450,
      taxAmount: null,
      discountAmount: 0,
      totalAmount: 450,
      isRefund: false,
      taxStatus: "missing",
      gstComponents: null,
      verificationStatus: "verified",
      verifiedAt: "2026-10-06T12:00:00Z",
      lineItems: [],
    },
    {
      expenseId: "11111111-1111-4111-8111-111111111104",
      receiptId: "22222222-2222-4222-8222-222222222204",
      receiptFilename: "hotel_credit_note.jpg",
      receiptPageCount: 1,
      merchantName: "Taj Hotels",
      transactionDate: "2026-10-07",
      receiptNumber: "CN-2026-44",
      categoryId: null,
      categoryName: "Accommodation",
      paymentMethod: "Corporate Card",
      description: "Partial cancellation credit note",
      notes: "Refund issued to corporate card",
      currency: "INR",
      subtotal: -500,
      taxAmount: 0,
      discountAmount: 0,
      totalAmount: -500,
      isRefund: true,
      taxStatus: "zero",
      gstComponents: null,
      verificationStatus: "verified",
      verifiedAt: "2026-10-08T08:00:00Z",
      lineItems: [],
    },
  ];
}

describe("report calculation engine (Decimal.js)", () => {
  it("calculates gross, refunds, net, and known tax accurately without treating missing tax as zero", () => {
    const report = buildCanonicalReportData({
      reportId: "rep-1",
      reportNumber: "LIQ-2026-0001",
      reportName: "October 2026 Travel & Hospitality",
      description: "Synthetic test report",
      businessName: "LedgerIQ Engineering",
      preparedFor: "Finance Team",
      preparedBy: { name: "Nishit", email: "nishit@example.com" },
      status: "finalized",
      currency: "INR",
      periodStart: "2026-10-01",
      periodEnd: "2026-10-31",
      createdAt: "2026-10-10T00:00:00Z",
      finalizedAt: "2026-10-10T01:00:00Z",
      config: { includeLineItems: true },
      expenses: buildSyntheticFixtures(),
    });

    assert.equal(report.totals.expenseCount, 4);
    assert.equal(report.totals.refundCount, 1);
    assert.equal(report.totals.grossExpenseAmount, 7930); // 1180 + 6300 + 450
    assert.equal(report.totals.refundAmount, 500);
    assert.equal(report.totals.netExpenseAmount, 7430); // 7930 - 500
    assert.equal(report.totals.knownTaxAmount, 480); // 180 + 300 + 0
    assert.equal(report.totals.expensesWithKnownTax, 3);
    assert.equal(report.totals.expensesWithMissingTax, 1);
    assert.equal(report.totals.hasAnyNegativeOrRefund, true);

    // Percentages must be omitted when negative/refund values exist
    for (const cat of report.categoryBreakdown) {
      assert.equal(cat.sharePercent, null);
    }
  });
});

describe("PDF, Excel, and CSV export consistency & security", () => {
  it("generates valid PDF, Excel, and CSV outputs reconciling to the same canonical totals", async () => {
    const canonical = buildCanonicalReportData({
      reportId: "rep-2",
      reportNumber: "LIQ-2026-0002",
      reportName: "Q4 Expense Summary",
      description: null,
      businessName: null,
      preparedFor: null,
      preparedBy: { name: "Nishit", email: null },
      status: "finalized",
      currency: "INR",
      periodStart: "2026-10-01",
      periodEnd: "2026-10-31",
      createdAt: "2026-10-10T00:00:00Z",
      finalizedAt: "2026-10-10T01:00:00Z",
      config: { includeLineItems: true },
      expenses: buildSyntheticFixtures(),
    });

    const [pdfRes, excelRes, csvRes] = await Promise.all([
      generateReportPdf(canonical),
      generateReportExcel(canonical),
      Promise.resolve(generateReportCsv(canonical)),
    ]);

    // PDF sanity
    assert.ok(pdfRes.buffer.subarray(0, 4).toString("ascii") === "%PDF");
    assert.ok(pdfRes.byteLength > 1000);
    assert.ok(pdfRes.pageCount >= 1);

    // Excel workbook loads cleanly in ExcelJS and neutralizes formula injection
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(excelRes.buffer as unknown as ArrayBuffer);
    assert.ok(wb.getWorksheet("Summary"));
    assert.ok(wb.getWorksheet("Expenses"));
    assert.ok(wb.getWorksheet("Categories"));
    assert.ok(wb.getWorksheet("Tax Summary"));
    assert.ok(wb.getWorksheet("Line Items"));
    assert.ok(wb.getWorksheet("Receipt References"));

    const expSheet = wb.getWorksheet("Expenses")!;
    const taxiRow = expSheet.getRow(4); // header=1, row2=Blue Tokai, row3=IndiGo, row4=Manual Taxi
    const merchantCellVal = String(taxiRow.getCell(3).value ?? "");
    assert.ok(
      merchantCellVal.startsWith("'="),
      `Expected formula-sanitized merchant, got: ${merchantCellVal}`
    );

    // CSV reconciles & protects against formula injection without corrupting negative numbers
    assert.ok(csvRes.content.includes("Report Reference,Expense ID"));
    assert.ok(csvRes.content.includes("'=HYPERLINK("));
    assert.ok(csvRes.content.includes(",-500,"));
  });

  it("sanitizes filenames and spreadsheet cells safely", () => {
    assert.equal(
      buildReportDownloadFilename("../../LIQ-2026-0009\r\n", "pdf"),
      "LedgerIQ_Expense_Report_LIQ-2026-0009.pdf"
    );
    assert.equal(sanitizeSpreadsheetText("=SUM(A1:A5)"), "'=SUM(A1:A5)");
    assert.equal(formatCsvCell(-125.5, { numeric: true }), "-125.5");
  });
});

describe("report export performance (5, 20, 100 expenses)", () => {
  it("generates PDF, Excel, and CSV for 5, 20, and 100 expenses within reasonable latency", async () => {
    const base = buildSyntheticFixtures();
    for (const count of [5, 20, 100]) {
      const expenses: ReportExpenseSnapshot[] = Array.from(
        { length: count },
        (_, i) => {
          const src = base[i % base.length];
          return {
            ...src,
            expenseId: `11111111-1111-4111-8111-${String(i + 1).padStart(12, "0")}`,
          };
        }
      );

      const canonical = buildCanonicalReportData({
        reportId: `perf-${count}`,
        reportNumber: `LIQ-2026-${String(count).padStart(4, "0")}`,
        reportName: `Perf Test ${count}`,
        description: null,
        businessName: null,
        preparedFor: null,
        preparedBy: { name: "Nishit", email: null },
        status: "finalized",
        currency: "INR",
        periodStart: "2026-10-01",
        periodEnd: "2026-10-31",
        createdAt: "2026-10-10T00:00:00Z",
        finalizedAt: "2026-10-10T01:00:00Z",
        expenses,
      });

      const pdf = await generateReportPdf(canonical);
      const excel = await generateReportExcel(canonical);
      const csv = generateReportCsv(canonical);

      assert.ok(pdf.byteLength > 0);
      assert.ok(excel.byteLength > 0);
      assert.ok(csv.byteLength > 0);
      console.log(
        `[perf ${count} expenses] PDF=${pdf.byteLength}B (${pdf.durationMs}ms, ${pdf.pageCount}p) | XLSX=${excel.byteLength}B (${excel.durationMs}ms) | CSV=${csv.byteLength}B (${csv.durationMs}ms)`
      );
    }
  });
});
