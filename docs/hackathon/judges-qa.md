# LedgerIQ — Judges Q&A Preparation

### 1. Why did you choose this problem?
Turning scattered receipts into an accurate expense report is a universal, high-friction workflow for individuals, freelancers, and teams—and it requires combining multimodal AI understanding with strict financial accuracy, not just raw text extraction.

### 2. Why did you use Gemini?
Google Gemini natively understands both receipt images (JPEG/PNG/WebP) and multi-page PDFs with structured JSON `responseSchema` output, eliminating the need to maintain a heavy Python OCR cluster in production while keeping the model configurable via `GEMINI_MODEL`.

### 3. Why Next.js and Supabase?
Next.js App Router gives us React Server Components, server-only API Route Handlers, and SSR session protection in one full-stack TypeScript codebase. Supabase provides PostgreSQL with Row Level Security, Auth, and private S3-compatible Storage without managing separate backend infrastructure.

### 4. What happens when AI returns incorrect or missing information?
AI-extracted expenses are never marked `verified` automatically. Deterministic checks flag arithmetic mismatches, ambiguous dates/currencies, and missing fields (`needs_review`), and the side-by-side workspace lets users inspect the original receipt and edit any field while preserving `receipts.extracted_data`.

### 5. How are duplicate expenses detected?
Two layers: (1) **Exact SHA-256 file hash** at upload (`receipts.file_hash`) catches identical re-uploads before AI processing; (2) **Explainable transaction similarity** (`merchant-normalization`, Levenshtein + token similarity, currency-matched amount, date proximity, and receipt number) flags candidate pairs for human resolution (`Keep both`, `Mark duplicate`).

### 6. How are financial calculations kept accurate?
All monetary calculations use **PostgreSQL `NUMERIC(18, 4)`** and **`Decimal.js`** (`ROUND_HALF_UP`), never ordinary IEEE-754 JavaScript floating-point addition. Unknown/null tax amounts are tracked separately (`expensesMissingTax`) rather than silently treated as zero.

### 7. How do you prevent unauthorized access and finalized report tampering?
Every private table enforces Row Level Security (`auth.uid() = user_id`), storage buckets are private with owner-scoped folder policies, `activity_logs` is `SELECT`-only for users (appended only via `log_user_activity`), and PostgreSQL triggers (`trg_prevent_finalized_report_snapshot_mutation`, `trg_prevent_finalized_report_delete`) enforce immutable report snapshots.

### 8. How do you handle formula injection in Excel and CSV exports?
All user-controlled text fields (`merchant_name`, `description`, `notes`, etc.) pass through `sanitizeSpreadsheetText` / `formatCsvCell`, which prefixes formula-triggering characters (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'` while keeping genuine signed numbers intact.

### 9. How do you manage AI processing costs and rate limits?
SHA-256 deduplication avoids re-processing identical files, digital PDFs extract text locally via `unpdf` first, batch extraction runs with bounded concurrency (`2`), and `src/lib/security/rate-limit.ts` enforces per-user sliding-window limits (`15` extractions/min, `30` uploads/min).

### 10. Which components were adapted from Sanjevani?
As documented in `docs/architecture/sanjevani-integration.md`, we inspected `nishit546/Sanjevani` (MIT License) for upload config patterns, retry classification, Indian GSTIN regex awareness, and insight-card layout concepts—excluding all healthcare/medical logic and building LedgerIQ's Next.js/TypeScript/Supabase/Gemini/Reporting/Analytics architecture independently.

### 11. What are the current limitations and what would you build next?
Current limitations include single-currency per report (no automatic FX conversion), heuristic duplicate thresholds, and no org-level approval hierarchy yet. Next steps: organization approval workflows, multi-currency FX rates, and direct accounting exports.
