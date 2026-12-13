# LedgerIQ

**Intelligence behind every expense.**

An AI-powered expense automation and financial management SaaS application built for the **Edvinci AI Hackathon 2026**.

---

## Problem Statement

Turn a pile of receipts into a finished expense report.

## Project Objectives

LedgerIQ enables users to upload multiple receipts in image or PDF format and automatically:

1. Extract structured financial fields using multimodal AI.
2. Categorize expenses into standardized accounting categories.
3. Detect duplicate receipts and flag missing or inconsistent data.
4. Provide a fast manual verification workflow.
5. Generate audit-ready PDF and Excel expense reports.

---

## Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4, `shadcn/ui`, Lucide React, Motion
- **Backend & Validation:** Next.js Route Handlers, Server Actions, Zod
- **Database, Auth & Storage:** Supabase PostgreSQL, Supabase Auth (`@supabase/ssr`), Supabase Storage
- **AI Extraction *(planned)*:** Google Gemini API
- **Analytics & Exports *(planned)*:** Recharts, React Hook Form, jsPDF / jsPDF-AutoTable, ExcelJS, date-fns
- **Deployment:** Vercel

---

## Local Development

### Prerequisites
- **Node.js** 20+
- **npm** 10+
- **Supabase CLI** (optional for local DB / type generation)

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file from `.env.example`:

   ```bash
   cp .env.example .env.local
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) or check [http://localhost:3000/api/health](http://localhost:3000/api/health).

### Available Scripts

- `npm run dev` — Start the Next.js development server
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run lint` — Run ESLint
- `npm run build` — Build for production
- `npm run start` — Start the production server

---

## Environment Variables

See [.env.example](.env.example):

| Variable | Scope | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable/anon key |
| `GEMINI_API_KEY` | Server-only | Google Gemini API key |
| `GEMINI_MODEL` | Server-only | Target Gemini model identifier |
| `NEXT_PUBLIC_APP_URL` | Public | Base application URL (`http://localhost:3000`) |

> Private credentials (`.env.local`, `.env`) are excluded from Git via `.gitignore` and are never imported into Client Components. The public landing page renders cleanly even when Supabase or Gemini credentials are not yet configured.

---

## Supabase Setup, Migrations & Types

### 1. Apply Database Migrations
Version-controlled SQL migrations live in `supabase/migrations/`:

1. `202612110001_initial_schema.sql` — Enums, 9 core tables, composite ownership keys, `handle_new_user()` profile trigger
2. `202612110002_indexes_and_constraints.sql` — Query indexes, financial check constraints, and finalized-report protection triggers
3. `202612110003_row_level_security.sql` — Row Level Security policies across all 9 tables
4. `202612110004_storage_policies.sql` — Private `receipts` (10 MB) and `reports` (20 MB) storage buckets and path-scoped policies
5. `202612110005_default_categories.sql` — 15 default system expense categories

Push migrations to your linked Supabase project:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

### 2. Generate Live TypeScript Types
`src/types/database.types.ts` currently contains **provisional** types matching the migration SQL. Once migrations are applied to your Supabase project, regenerate the live schema types:

```bash
npx supabase gen types typescript --project-id <your-project-ref> --schema public > src/types/database.types.ts
```

### 3. Development Seed Data
`supabase/seed.sql` provides **development-only** sample receipts, verified expenses, and a draft report (it skips automatically if no `auth.users` record exists). Do not run `seed.sql` in production.

---

## Database & Security Architecture

See [docs/database-architecture.md](docs/database-architecture.md) for the full Entity Relationship diagram, `ON DELETE` retention rules, and financial constraints.

### Key Financial & Security Decisions
- **Exact Numeric Precision:** Monetary values use `NUMERIC(18,4)` rather than floating-point types; missing values stay `NULL` rather than defaulting to `0`.
- **Composite Ownership FKs:** Child tables (`processing_jobs`, `expenses`, `expense_items`, `report_items`) enforce same-owner and matching-currency constraints at the database level.
- **Row Level Security:** Every table enables RLS using `auth.uid()`. Anonymous users have no access to financial records; system categories are read-only; `activity_logs` and `processing_jobs` mutations are restricted to trusted server operations.
- **Private Storage:** Receipts and generated reports live in private buckets scoped to `<user-id>/<entity-id>/<filename>` and are accessed via authenticated sessions or short-lived signed URLs.

---

## Authentication & Session Architecture

See [docs/authentication.md](docs/authentication.md) for full details and manual Supabase Dashboard setup steps.

- **Supabase Auth + SSR:** Email/password, Google OAuth (PKCE via `/auth/callback`), email verification (`/auth/confirm`, `/verify-email`), and password recovery (`/forgot-password`, `/reset-password`).
- **Next.js 16 Proxy (`src/proxy.ts`):** Refreshes expiring auth cookies, redirects unauthenticated workspace requests to `/login?next=...`, and redirects authenticated users away from `/login` and `/register`.
- **Server Guards (`src/lib/auth/`):** `getAuthenticatedUser()`, `requireAuthenticatedUser()`, and `getCurrentUserProfile()` verify sessions via `supabase.auth.getUser()` and deduplicate per-request via React `cache()`.
- **Protected Workspace:** `/dashboard`, `/settings`, `/receipts`, `/expenses`, `/reports`, and `/analytics` are protected by both `src/proxy.ts` and `src/app/(workspace)/layout.tsx`.

### Testing Authentication Locally
1. Populate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_APP_URL` in `.env.local`.
2. Apply migrations (`npx supabase db push`) and configure Redirect URLs + Google OAuth in the Supabase Dashboard.
3. Run `npm run dev` and test registration (`/register`), email confirmation, login (`/login`), password recovery (`/forgot-password`), protected route redirects, profile updates (`/settings`), and sign out.

---

## Workspace & Dashboard Architecture

See [docs/dashboard-architecture.md](docs/dashboard-architecture.md) for full details.

- **Persistent Workspace Shell:** Collapsible desktop sidebar, mobile navigation drawer, breadcrumbs, and user menu across `/dashboard`, `/receipts`, `/expenses`, `/reports`, `/analytics`, and `/settings`.
- **Dashboard Overview (`/dashboard`):**
  - URL-persisted date range (`7d`, `30d`, `this_month`, `last_month`, `this_year`, `all_time`, `custom`) and currency filters.
  - 4 financial summary cards backed by PostgreSQL `NUMERIC(18,4)` RPCs (`get_dashboard_summary`).
  - Recharts verified expense trend (`get_expense_trend`) and category breakdown (`get_category_breakdown`).
  - 8-state receipt processing summary, recent receipts, recent expenses, recent reports, and `activity_logs` timeline.
  - Onboarding workflow card derived from actual user records for new accounts.
- **Workspace Page Foundations:** Server-filtered and paginated `/receipts`, `/expenses`, `/reports`, and `/analytics` pages alongside `/settings`.

---

## Receipt Upload & Document Management (Phase 06)

See [docs/receipt-upload-architecture.md](docs/receipt-upload-architecture.md) for the complete upload lifecycle, validation strategy, and Sanjevani reference notes.

- **Supported Formats:** JPEG, JPG, PNG, WebP, PDF (max 10 MB/file, 20 files/batch, 3 concurrent uploads via `src/constants/upload-config.ts`).
- **Secure Upload Pipeline:**
  - `POST /api/receipts/upload/init` — Authenticates user, checks exact SHA-256 duplicates, and issues a signed Supabase Storage upload URL (`<user-id>/<receipt-id>/<uuid>-<sanitized-filename>`).
  - Direct XHR upload with real byte-level progress and `AbortSignal` cancellation.
  - `POST /api/receipts/upload/complete` — Server-side magic-byte inspection, authoritative SHA-256 hashing, idempotent `receipts` insert, and `log_user_activity` audit event.
  - `POST /api/receipts/upload/abort` — Orphaned storage object cleanup.
- **Receipt Management (`/receipts`):** Search, status/MIME/date filters, sorting, pagination, bulk selection/deletion (respecting verified expense & report dependencies), and on-demand signed URL previews (`ImagePreview` + lazy-loaded `PdfPreview` via `pdfjs-dist`).

---

## AI Extraction & Document Processing (Phase 07)

See [docs/ai-extraction-architecture.md](docs/ai-extraction-architecture.md) for the complete extraction pipeline, prompt design, validation rules, and Sanjevani evaluation.

- **Gemini Multimodal & PDF Pipeline:** Powered by `@google/genai` (`gemini-2.5-flash` default via `GEMINI_MODEL`) with `responseMimeType: "application/json"` + native `responseSchema` and Zod validation (`structuredExtractionSchema`).
- **PDF Strategy:** Server-side text extraction via `unpdf` (`maxPdfPages = 10`); falls back to Gemini multimodal PDF input for scanned/image-only PDFs.
- **Deterministic Financial Validation:** `BigInt` micro-unit (`10^-4`) total consistency checks, refund support, ambiguous date/currency flagging, and authorized category resolution (`Uncategorized` fallback).
- **Job Lifecycle & APIs:** Atomic `acquire_processing_job`, `complete_processing_job`, and `fail_processing_job` RPCs (`202612120002_extraction_pipeline.sql`) backing `POST /api/receipts/[id]/process`, `GET /api/receipts/[id]/processing`, and `POST /api/receipts/[id]/retry`.
- **Receipts Workspace:** Individual & bounded-concurrency batch extraction (`maxConcurrentProcessing = 2`) plus split-view read-only extraction preview (`ExtractionResultDialog`).

---

## Expense Verification & Duplicate Detection (Phase 08)

See [docs/expense-verification.md](docs/expense-verification.md) for the complete verification rules, optimistic concurrency model, and duplicate scoring design.

- **Expenses Workspace (`/expenses`):** Currency-isolated verified summary metrics, status tabs with live counts (`All`, `Needs review`, `Verified`, `Drafts`, `Rejected`), duplicate warnings filter, search/category/currency filtering, pagination, and bulk verify / bulk category update.
- **Side-by-Side Review (`/expenses/[id]`):** Split-screen `ExpenseReviewWorkspace` pairing `ImagePreview` or lazy-loaded `PdfPreview` with editable financial fields, itemized line-item editor, original AI extraction reference & restore, real-time `decimal.js` validation, and `expense_revisions` audit timeline.
- **Manual Entry (`/expenses/new`):** Direct expense creation with optional immediate verification.
- **Intelligent Duplicate Detection:** Deterministic, explainable multi-signal scoring (`merchant-normalization`, `string-similarity`, `duplicate-scoring`) persisted in `expense_duplicate_candidates` with side-by-side `DuplicateComparisonDialog` (`Keep both`, `Mark current as duplicate`, `Mark candidate as duplicate`).
- **Optimistic Concurrency & Integrity:** `revision` checks on all mutations, verified-edit revocation back to `needs_review`, rejection with reason + restoration, and user-scoped custom category management (`/api/categories`).

---

## Expense Report Generation & Exports (Phase 09)

See [docs/report-generation.md](docs/report-generation.md) for the complete calculation engine, immutable snapshot policy, and export specifications.

- **Reports Workspace (`/reports`):** Summary cards (`Total`, `Draft`, `Finalized`, `Archived`), search, status/currency filters, sorting, pagination, and export availability indicators.
- **5-Step Report Builder (`/reports/new`, `/reports/[id]/edit`):** Guided workflow for report details, atomic `LIQ-YYYY-NNNN` reference generation, automatic/manual/preselected verified expense selection (`Create expense report` shortcut from `/expenses`), section & grouping configuration, live `ReportPreview`, and draft saving or finalization.
- **Immutable Snapshots & Lifecycle (`/reports/[id]`):** Finalizing freezes `report_items.expense_snapshot` and `reports.report_snapshot` (enforced by PostgreSQL triggers), with safe archiving, restoring, and duplicating as a new draft.
- **Multi-Format Exports:** Canonical `Decimal.js`-aggregated data rendered to **PDF** (`jsPDF` + `jspdf-autotable`), **Excel** (`ExcelJS` multi-sheet workbook with numeric cells & formula-injection protection), and **CSV** (RFC 4180 UTF-8 with formula sanitization), stored in the private `reports` Supabase bucket and streamed via authorized download routes.

---

## Advanced Analytics & Financial Intelligence (Phase 10)

See [docs/analytics-architecture.md](docs/analytics-architecture.md) for the financial inclusion rules, statistical anomaly methodology, and privacy model.

- **Analytics Workspace (`/analytics`):** Multi-tab interface (`Overview`, `Spending`, `Merchants`, `Taxes`, `Receipt Processing`) with URL-persisted filters (date presets, custom ranges, currency, category, payment method, transaction type, and period comparison).
- **Deterministic Aggregation (`Decimal.js`):** Reconciles gross spending, refunds, net spending, average transaction, monthly average, category breakdown, normalized merchant summaries, payment method totals, and known vs. missing tax (including CGST/SGST/IGST when recorded).
- **Recharts Visualizations:** Lazy-loaded `SpendingTrendChart` (Bar/Area toggle) and `CategoryBarChart` with signed-value handling.
- **Operational Pipeline Metrics:** Separates uploaded receipt counts from `processing_jobs` attempt counts, success rates, median/average durations, retries, and provider breakdowns.
- **Explainable Anomalies & Insights:** Median + MAD/IQR outlier detection (minimum 8 comparable historical records), recurring pattern recognition, persistent `analytics_insights` acknowledgements, deterministic insights, and optional user-triggered Gemini summary with deterministic fallback.
- **Analytics Exports:** Filter-aware CSV, Excel, and PDF exports via `POST /api/analytics/export`.

---

## Implementation Status

### Implemented & Hardened
- **Phase 01–10:** Next.js App Router, LedgerIQ design system & landing page, Supabase schema + RLS + Storage, Supabase Auth + SSR, Dashboard & Workspace shell, Bulk Receipt Upload + Previews, Gemini AI Extraction Engine, Expense Verification + Duplicate Detection, PDF/Excel/CSV Report Generation, and Advanced Financial Analytics.
- **Phase 11 (Production Hardening):** Least-privilege PostgreSQL grants (`202612130002`), HTTP security headers + CSP (`next.config.ts`), PostgreSQL-backed API rate limiting, direct-DB & storage security verification, and [docs/production-readiness.md](docs/production-readiness.md).
