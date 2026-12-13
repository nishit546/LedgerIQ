# LedgerIQ — Pitch Deck Content (10 Slides)

## Slide 1: Title
- **Title:** LedgerIQ — Intelligence Behind Every Expense
- **Subtitle:** Turn a pile of receipts into a finished expense report
- **Visual:** LedgerIQ wordmark + clean split-screen preview of a receipt transforming into a structured report.
- **Speaker Notes:** Introduce LedgerIQ for Edvinci AI Hackathon 2026.

## Slide 2: The Problem
- **Bullets:** Scattered image & PDF receipts; repetitive manual data entry; missing tax/date details; duplicate reimbursement claims; slow report compilation.
- **Visual:** Clean 5-icon workflow friction diagram.
- **Speaker Notes:** Manual expense reporting wastes time and introduces silent arithmetic and duplicate errors.

## Slide 3: The Solution
- **Bullets:** Bulk image & PDF upload; Gemini multimodal extraction; deterministic `Decimal.js` validation; human-in-the-loop verification; one-click PDF, Excel, and CSV reports.
- **Visual:** End-to-end 7-stage pipeline (`Upload → Extract → Categorize → Validate → Verify → Report → Analyze`).

## Slide 4: Product Workflow
- **Bullets:** Direct-to-Storage signed uploads; SHA-256 + transaction-similarity duplicate checks; side-by-side document review; immutable `LIQ-YYYY-NNNN` report snapshots.
- **Visual:** Mermaid workflow diagram.

## Slide 5: Key Differentiators
- **Bullets:** AI never auto-verifies financial records; `Decimal.js` & PostgreSQL `NUMERIC(18,4)` arithmetic; immutable report snapshots; formula-injection-safe Excel/CSV exports; statistical MAD/IQR anomaly review.
- **Visual:** Comparison table (Basic OCR vs. LedgerIQ).

## Slide 6: AI Extraction & Financial Validation
- **Bullets:** Gemini (`gemini-3.8-flash` / `2.5-flash`) with native JSON `responseSchema`; `unpdf` text extraction for digital PDFs; untrusted-document prompt isolation; deterministic total/tax/line-item cross-checks.
- **Visual:** Split-screen screenshot of `/expenses/[id]`.

## Slide 7: System Architecture
- **Bullets:** Next.js App Router (RSC + Route Handlers); Supabase Auth, PostgreSQL (12 migrations + RLS), Private Storage (`receipts`, `reports`); Recharts, jsPDF, ExcelJS.
- **Visual:** Mermaid system architecture diagram.

## Slide 8: Security & Financial Integrity
- **Bullets:** Row Level Security (`auth.uid() = user_id`) on all private tables; append-only `activity_logs` & `expense_revisions`; PostgreSQL triggers blocking finalized report tampering; CSP, HSTS & rate limiting.
- **Visual:** Security layers diagram.

## Slide 9: Live Demonstration & Verified Results
- **Bullets:** 40/40 automated unit & security tests passed; 16/16 live E2E integration steps passed against Supabase + Gemini; 6/6 direct-DB & Storage security checks passed; 33/33 production routes built.
- **Visual:** Live demo walkthrough + measured local export timings (100-expense PDF in 87 ms, Excel in 21 ms).

## Slide 10: Impact & Future Scope
- **Bullets:** Immediate relief for freelancers, consultants, and teams; Future: multi-currency FX conversion, org/manager approval workflows, accounting exports (Tally/QuickBooks/Xero), and mobile capture.
- **Speaker Notes:** Thank the judges and invite questions.
