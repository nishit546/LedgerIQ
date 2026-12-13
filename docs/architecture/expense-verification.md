# LedgerIQ Expense Verification & Duplicate Detection (Phase 08)

## Overview

Phase 08 introduces the human-in-the-loop expense verification workspace, decimal-safe financial validation, optimistic concurrency, revision history, and explainable transaction-level duplicate detection.

AI-extracted expenses are never marked `verified` automatically. Users review extracted fields side-by-side against the original receipt document, resolve any validation warnings or duplicate candidates, and explicitly verify or reject each record.

---

## Database Architecture

Migration: `supabase/migrations/202612120003_expense_verification_and_duplicates.sql`

- **`expenses` additions:**
  - `revision` (`INTEGER`, optimistic concurrency version)
  - `normalized_merchant` (`TEXT`, indexed for duplicate candidate matching)
  - `rejection_reason` (`TEXT`)
  - `verification_metadata` (`JSONB`, stores acknowledged warnings and verification context)
  - `source` (`TEXT`, `'ai_extraction' | 'manual'`)
- **`expense_duplicate_candidates`:**
  - Tracks candidate pairs (`expense_id`, `candidate_expense_id`) with `similarity_score`, `detection_method`, `matching_signals`, `status` (`pending_review | kept_both | marked_duplicate | dismissed`), and resolution audit fields.
  - Protected by composite owner foreign keys and Row Level Security (`auth.uid() = user_id`).
- **`expense_revisions`:**
  - Immutable revision history capturing `revision_number`, `change_type`, `changed_fields`, `previous_values`, `new_values`, and `reason`.

---

## Verification Rules (`src/features/expenses/utils/verification-validation.ts`)

All monetary calculations use `decimal.js` to avoid IEEE-754 floating-point rounding issues.

- **Blocking errors (prevent verification):**
  - `MISSING_MERCHANT`: Merchant name is blank.
  - `MISSING_DATE`: Transaction date is missing or not `YYYY-MM-DD`.
  - `UNKNOWN_CURRENCY`: Currency is not a valid 3-letter ISO code.
  - `MISSING_TOTAL`: Total amount is missing or non-numeric.
- **Review warnings (require acknowledgement):**
  - `TOTAL_MISMATCH`: `subtotal + tax - discount` differs from `total_amount` beyond tolerance (`0.05`).
  - `LINE_ITEMS_MISMATCH`: Sum of line item totals differs from `subtotal` (or `total_amount` when subtotal is absent).
- **Verified edit revocation:**
  - Editing a `verified` expense requires explicit confirmation (`confirmVerifiedEdit: true`), revokes `verified` status back to `needs_review`, increments `revision`, and logs a revision entry.

---

## Duplicate Detection (`src/features/expenses/utils/duplicate-scoring.ts`)

Transaction-level duplicate detection runs automatically after AI extraction (`extraction.service.ts`) and can be re-triggered on demand (`POST /api/expenses/[id]/duplicates`).

1. **Merchant normalization** (`merchant-normalization.ts`): Lowercases, strips punctuation, removes legal suffixes (`pvt`, `ltd`, `inc`, `llc`, etc.), and collapses whitespace.
2. **String similarity** (`string-similarity.ts`): Combines Levenshtein similarity and token-set Jaccard similarity.
3. **Explainable scoring** (`duplicate-scoring.ts`):
   - Requires matching `currency` (when both present).
   - Evaluates merchant similarity (up to 25 pts), amount match (up to 35 pts), date proximity within 2 days (up to 25 pts), and receipt/invoice number match (up to 15 pts).
   - Missing fields never count as matches.
   - Thresholds: `>= 75` (`high_similarity`), `>= 55` (`possible_duplicate`).
4. **Resolution** (`DuplicateComparisonDialog` / `POST /api/expenses/[id]/duplicates/resolve`):
   - `keep_both` — Marks candidate `kept_both` so both expenses remain active.
   - `mark_current_duplicate` — Rejects the current expense with duplicate reason and links resolution.
   - `mark_candidate_duplicate` — Rejects the candidate expense with duplicate reason.

---

## Routes & API Endpoints

- **UI Pages:**
  - `/expenses` — Summary metrics (currency-isolated), status tabs with counts, duplicate warnings filter, search/category/currency filters, bulk verify & bulk category update.
  - `/expenses/new` — Manual expense entry (`ManualExpenseForm`).
  - `/expenses/[id]` — Split-screen `ExpenseReviewWorkspace` with `ImagePreview` / lazy `PdfPreview`, original AI extraction restore, real-time validation, line-item editor, duplicate comparison, reject/restore, and revision history.
- **API Routes:**
  - `GET / POST /api/expenses`
  - `GET / PATCH /api/expenses/[id]`
  - `POST /api/expenses/[id]/verify`
  - `POST /api/expenses/[id]/reject`
  - `POST /api/expenses/[id]/restore`
  - `GET / POST /api/expenses/[id]/duplicates`
  - `POST /api/expenses/[id]/duplicates/resolve`
  - `POST /api/expenses/bulk-verify`
  - `POST /api/expenses/bulk-update`
  - `GET / POST /api/categories` and `PATCH / DELETE /api/categories/[id]`
