# LedgerIQ Expense Report Generation & Export System (Phase 09)

## Overview

Phase 09 completes the LedgerIQ workflow (**Upload → Extract → Categorize → Validate → Verify → Report → Download**) by transforming verified expenses into reproducible, immutable financial reports in **PDF**, **Excel (.xlsx)**, and **CSV** formats.

---

## Architecture

### Canonical Report Data Model (`src/features/reports/types/report.types.ts`)
- Single source of truth (`CanonicalReportData`) consumed identically by:
  - HTML/CSS `ReportPreview` (`/reports/new` Step 4 and `/reports/[id]`)
  - `pdf-exporter.ts` (`jsPDF` + `jspdf-autotable`)
  - `excel-exporter.ts` (`ExcelJS`)
  - `csv-exporter.ts` (RFC 4180 UTF-8 CSV)

### Deterministic Calculation Engine (`src/features/reports/services/report-calculation.service.ts`)
- Uses `decimal.js` for all monetary sums (`ROUND_HALF_UP`, 2 decimal places).
- Tracks `grossExpenseAmount`, `refundAmount`, `netExpenseAmount`, `knownSubtotalAmount`, `knownTaxAmount`, and `knownDiscountAmount`.
- Preserves negative/refund signs and omits category share percentages whenever refunds/negative totals are present so percentages never mislead.
- Separates `known` / `zero` tax amounts from `missing` tax records (`expensesWithMissingTax`) rather than silently treating unknown tax as zero.

### Expense Eligibility & Currency Isolation
- Only `verified` expenses in a single ISO currency without unresolved `pending_review` duplicate candidates or blocking validation errors can be included in finalized reports.
- `uq_report_items_report_expense` prevents duplicate inclusion of the same expense in one report.
- Previously reported expenses and out-of-period expenses trigger explicit warnings (and require acknowledgement in `reimbursementMode`).

---

## Database & Immutable Snapshots

Migration: `supabase/migrations/202612120004_report_generation_and_snapshots.sql`

- **Atomic Report Reference Generation:** `generate_next_report_number(p_year)` backed by `report_number_counters` issues collision-safe `LIQ-YYYY-NNNN` references per user per year.
- **Immutable Finalization:** `finalizeReportForUser` freezes `report_items.expense_snapshot`, persists `reports.report_snapshot`, `total_amount`, `total_tax`, `expense_count`, and `finalized_at`, and transitions `status` from `draft` to `finalized`.
- **DB Enforcement:** `trg_prevent_finalized_report_snapshot_mutation` and `trg_prevent_finalized_report_delete` prevent mutating financial totals, snapshots, or deleting finalized/archived reports.
- **Report Revision Policy:** Finalized reports are immutable; users can duplicate a finalized report as a new draft (`POST /api/reports/[id]/duplicate`), which generates a new `LIQ-YYYY-NNNN` reference and re-validates expense eligibility.

---

## Export Formats & Security

1. **PDF (`pdf-exporter.ts`):**
   - A4 portrait layout with LedgerIQ branding, metadata, financial overview, repeated-header expense table, category breakdown, payment method summary, tax summary (including CGST/SGST/IGST when recorded), optional line items, receipt reference appendix, and page-numbered footer.
   - Uses ISO currency codes (`INR 1,180.00`) in standard Helvetica PDF fonts to prevent broken Unicode glyphs.
2. **Excel (`excel-exporter.ts`):**
   - Multi-sheet workbook (`Summary`, `Expenses`, `Categories`, `Tax Summary`, optional `Line Items`, optional `Receipt References`).
   - Frozen header rows, auto-filters, genuine numeric monetary cells with currency `numFmt`, precision-safe fallback (`> 9,999,999,999,999` stored as text), and formula-injection neutralization (`sanitizeSpreadsheetText`) on all user-controlled text.
3. **CSV (`csv-exporter.ts`):**
   - UTF-8 RFC 4180 export with formula-injection protection (`=`, `+`, `-`, `@`, `\t`, `\r`) on text fields while keeping legitimate negative numbers unquoted.
4. **Private Storage & Download Authorization (`report-export.service.ts`):**
   - Stores generated exports in the private `reports` bucket (`<user-id>/<report-id>/report.{pdf,xlsx,csv}`).
   - `GET /api/reports/[id]/download/[format]` verifies session + ownership and streams with sanitized `Content-Disposition` filenames (`LedgerIQ_Expense_Report_LIQ-YYYY-NNNN.{pdf,xlsx,csv}`) and `Cache-Control: private, no-store`.
