# LedgerIQ Database Architecture

This document describes the PostgreSQL schema, ownership model, Row Level Security (RLS), storage architecture, and financial integrity rules defined in `supabase/migrations/`.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 profile"
    AUTH_USERS ||--o{ CATEGORIES : "owns custom"
    AUTH_USERS ||--o{ RECEIPTS : "uploads"
    AUTH_USERS ||--o{ PROCESSING_JOBS : "tracks"
    AUTH_USERS ||--o{ EXPENSES : "owns"
    AUTH_USERS ||--o{ REPORTS : "generates"
    AUTH_USERS ||--o{ ACTIVITY_LOGS : "audits"

    RECEIPTS ||--o{ PROCESSING_JOBS : "has attempts"
    RECEIPTS ||--o{ EXPENSES : "produces"
    RECEIPTS o|--o| RECEIPTS : "duplicate_of"

    CATEGORIES ||--o{ EXPENSES : "categorizes"
    EXPENSES ||--o{ EXPENSE_ITEMS : "itemized into"

    REPORTS ||--o{ REPORT_ITEMS : "contains"
    EXPENSES ||--o{ REPORT_ITEMS : "snapshotted in"
```

---

## 2. Core Tables & Enums

| Table | Purpose | Key Constraints |
| --- | --- | --- |
| `profiles` | Extends `auth.users` with currency (`INR` default) and timezone (`Asia/Kolkata`) | PK `id -> auth.users(id)`, `chk_profiles_currency` |
| `categories` | 15 system default categories (`user_id IS NULL`) + user-defined categories | `chk_categories_ownership_default`, scoped unique name indexes |
| `receipts` | Uploaded document metadata, private storage path, file hash, raw OCR text, JSONB extraction | `file_size > 0`, `uq_receipts_id_user`, `duplicate_of <> id` |
| `processing_jobs` | Retryable extraction attempts (`gemini_vision`, `local_ocr`, `pdf_text_extraction`, `hybrid_extraction`) | Composite FK `(receipt_id, user_id)`, partial unique active job index |
| `expenses` | Extracted & verified financial records using `NUMERIC(18,4)` | `chk_expenses_verified_required_fields`, `uq_expenses_id_user_currency` |
| `expense_items` | Ordered line items linked to an expense | Composite FK `(expense_id, user_id)`, `position >= 0` |
| `reports` | Single-currency expense report metadata (`draft`, `finalized`, `archived`) | `period_end >= period_start`, `uq_reports_id_user_currency` |
| `report_items` | Associates verified expenses with reports + immutable `expense_snapshot` | Composite FKs enforce same owner & matching currency; `UNIQUE(report_id, expense_id)` |
| `activity_logs` | Append-only audit trail for uploads, extraction, verification, and reports | Read-only for authenticated users; mutations via trusted server ops |

### Enums
- `receipt_status`: `uploaded`, `queued`, `processing`, `extracted`, `needs_review`, `verified`, `failed`, `duplicate`
- `processing_status`: `pending`, `processing`, `completed`, `failed`, `cancelled`
- `expense_status`: `draft`, `needs_review`, `verified`, `rejected`
- `report_status`: `draft`, `finalized`, `archived`

---

## 3. Ownership & Composite Foreign Keys

LedgerIQ enforces cross-table ownership at the **PostgreSQL constraint level** in addition to RLS:

- `processing_jobs(receipt_id, user_id)` references `receipts(id, user_id)`
- `expenses(receipt_id, user_id)` references `receipts(id, user_id)`
- `expense_items(expense_id, user_id)` references `expenses(id, user_id)`
- `report_items(report_id, user_id, currency)` references `reports(id, user_id, currency)`
- `report_items(expense_id, user_id, currency)` references `expenses(id, user_id, currency)`
- `trg_expenses_category_ownership` ensures `expenses.category_id` is either a system category (`user_id IS NULL`) or owned by the same `user_id`.

This guarantees User A can never attach User B's receipt, expense, or category to their own records, even if application code has a bug.

---

## 4. Deletion & Retention Behavior

| Relationship | `ON DELETE` Behavior | Rationale |
| --- | --- | --- |
| `auth.users -> profiles` | `CASCADE` | Removing an auth account cleans up its profile. |
| `receipts -> processing_jobs` | `CASCADE` | Processing attempts belong strictly to their parent receipt. |
| `receipts -> expenses` | `SET NULL` | Deleting a receipt detaches the file reference without silently destroying verified expenses or financial reports. |
| `expenses -> expense_items` | `CASCADE` | Line items have no independent lifecycle outside their expense. |
| `reports -> report_items` | `CASCADE` (drafts only) | Deleting a draft report removes its draft associations; finalized reports cannot be deleted by users. |
| `expenses -> report_items` | `RESTRICT` | Prevents deleting any expense that is referenced by a report. |

---

## 5. Financial Data Integrity

- **Exact Decimal Storage:** All monetary columns use `NUMERIC(18,4)` (and quantities use `NUMERIC(12,4)`). `FLOAT` and `REAL` are never used.
- **Missing vs. Zero:** Missing extracted amounts remain `NULL` until reviewed—never coerced to `0`.
- **Negative Transactions:** Refunds and credit notes are supported explicitly (`total_amount` has no artificial `>= 0` check).
- **Verified Expense Gate:** Transitioning an expense to `verified` requires non-empty `merchant_name`, `transaction_date`, `currency`, and `total_amount`.
- **Finalized Report Immutability:** `enforce_report_finalization()` and `guard_report_items_mutation()` freeze `expense_snapshot` on `report_items`, compute deterministic `total_amount`, `total_tax`, and `expense_count`, and block subsequent edits to finalized/archived report items or totals.

---

## 6. Row Level Security & Storage

- RLS is enabled on all 9 tables in `public`.
- System categories (`is_default = true`, `user_id IS NULL`) are readable by authenticated users and immutable to client sessions.
- `processing_jobs` and `activity_logs` are readable by their owner, while writes are restricted to trusted server-side operations.
- Private Supabase Storage buckets (`receipts` at 10 MB limit, `reports` at 20 MB limit) enforce path-prefix ownership via `(storage.foldername(name))[1] = auth.uid()::text`.
