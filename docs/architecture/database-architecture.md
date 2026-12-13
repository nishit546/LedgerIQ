# LedgerIQ Database Architecture

## Overview

LedgerIQ uses **Supabase PostgreSQL** with strict **Row Level Security (RLS)**, composite ownership foreign keys, `NUMERIC(18, 4)` monetary precision, and immutable audit/snapshot triggers across **12 version-controlled migrations** (`supabase/migrations/`).

---

## Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "auto-created via trigger"
    AUTH_USERS ||--o{ CATEGORIES : "custom categories"
    AUTH_USERS ||--o{ RECEIPTS : owns
    RECEIPTS ||--o{ PROCESSING_JOBS : "extraction attempts"
    RECEIPTS ||--o{ EXPENSES : "source document"
    CATEGORIES ||--o{ EXPENSES : categorizes
    EXPENSES ||--o{ EXPENSE_ITEMS : "line items"
    EXPENSES ||--o{ EXPENSE_REVISIONS : "revision history"
    EXPENSES ||--o{ EXPENSE_DUPLICATE_CANDIDATES : "duplicate pairs"
    AUTH_USERS ||--o{ REPORTS : owns
    REPORTS ||--o{ REPORT_ITEMS : contains
    EXPENSES ||--o{ REPORT_ITEMS : "referenced in"
    AUTH_USERS ||--o{ ACTIVITY_LOGS : "audit events"
    AUTH_USERS ||--o{ ANALYTICS_INSIGHTS : "anomaly acknowledgements"
```

---

## Core Tables

| Table | Purpose | Key Constraints & Security |
| :--- | :--- | :--- |
| `profiles` | Extends `auth.users` (`full_name`, `preferred_currency`, `timezone`) | Auto-created by `handle_new_user`; `SELECT, UPDATE` only (`id = auth.uid()`) |
| `categories` | 15 system defaults (`user_id IS NULL`) + user custom categories | System defaults read-only; custom categories scoped to `auth.uid()` |
| `receipts` | Uploaded document metadata, SHA-256 `file_hash`, `raw_ocr_text`, `extracted_data` | Private storage path; status enum (`uploaded`..`duplicate`); RLS owner-scoped |
| `processing_jobs` | Extraction attempt lifecycle (`pending`, `processing`, `completed`, `failed`, `cancelled`) | Acquired/completed atomically via `acquire_processing_job` & `complete_processing_job` |
| `expenses` | Extracted or manual expense records, `revision`, `normalized_merchant`, `rejection_reason` | Composite `(id, user_id, currency)` key; `enforce_expense_category_ownership` trigger |
| `expense_items` | Itemized receipt line items | Composite owner FK to `expenses`; RLS owner-scoped |
| `expense_duplicate_candidates` | Transaction-level duplicate pairs (`similarity_score`, `matching_signals`, `status`) | Composite owner FKs; `uq_duplicate_pair` canonical ordering |
| `expense_revisions` | Immutable edit & verification history (`revision`, `action`, `changes`) | `SELECT, INSERT` only for `authenticated` (no `UPDATE`/`DELETE`) |
| `reports` | Draft, finalized, and archived expense reports + `report_snapshot` | Immutable once `finalized`/`archived` via `trg_prevent_finalized_report_snapshot_mutation` & `trg_prevent_finalized_report_delete` |
| `report_items` | Joins reports to expenses + frozen `expense_snapshot` | Unique `(report_id, expense_id)`; RLS allows mutations only when parent report is `draft` |
| `report_number_counters` | Per-user per-year atomic `LIQ-YYYY-NNNN` counter | Updated atomically via `generate_next_report_number` |
| `activity_logs` | Audit trail (`report_finalized`, `expense_verified`, etc.) | `SELECT`-only for `authenticated`; appended only via `log_user_activity` (`SECURITY DEFINER`) |
| `analytics_insights` | Persisted anomaly acknowledgement/dismissal states | Unique `(user_id, insight_fingerprint)`; RLS owner-scoped |

---

## Storage Buckets

Both buckets are **private (`public = false`)** with 20 MB limits and owner-scoped RLS policies (`(storage.foldername(name))[1] = auth.uid()::text`):
- `receipts`: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`
- `reports`: `application/pdf`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `text/csv`

---

## Migration History (12 Migrations)

1. `202612110001_initial_schema.sql` — Core tables, enums, profile trigger
2. `202612110002_indexes_and_constraints.sql` — Check constraints, composite indexes, ownership triggers
3. `202612110003_row_level_security.sql` — RLS enabled on all tables + owner policies
4. `202612110004_storage_policies.sql` — Private `receipts` & `reports` buckets + Storage RLS
5. `202612110005_default_categories.sql` — Seeds 15 default expense categories
6. `202612110006_dashboard_aggregations.sql` — `get_dashboard_summary`, `get_expense_trend`, `get_category_breakdown`
7. `202612120001_activity_log_rpc.sql` — `log_user_activity` RPC
8. `202612120002_extraction_pipeline.sql` — Atomic job RPCs (`acquire_processing_job`, `complete_processing_job`, `fail_processing_job`)
9. `202612120003_expense_verification_and_duplicates.sql` — Revisions & duplicate candidates
10. `202612120004_report_generation_and_snapshots.sql` — Report snapshots, immutability triggers, atomic `LIQ-YYYY-NNNN` counters
11. `202612130001_analytics_and_insights.sql` — `analytics_insights` table + analytics indexes
12. `202612130002_grant_authenticated_privileges.sql` — Least-privilege schema/table/RPC grants to `authenticated`
