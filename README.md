# LedgerIQ

**Intelligence behind every expense.**  
*Built for Edvinci AI Hackathon 2026*

LedgerIQ transforms piles of unstructured receipt images and PDF invoices into structured, verified, and downloadable financial expense reports.

---

## Problem Statement & Solution

Manually converting scattered receipts into an expense report leads to repetitive data entry, arithmetic mistakes, missing tax breakdowns, and accidental duplicate claims.

LedgerIQ automates the entire workflow while keeping humans in control of final financial approval:

`Upload → Extract → Categorize → Validate → Verify → Report → Analyze`

---

## Key Features

- **Bulk Receipt Ingestion (`/receipts`):** Drag-and-drop JPEG, PNG, WebP, and PDF uploads directly to private Supabase Storage via signed URLs, with magic-byte inspection and SHA-256 exact duplicate detection.
- **Gemini Multimodal Extraction:** Server-only Google Gemini (`@google/genai`) + `unpdf` extraction into strict Zod schemas, with automatic category mapping across 15 default categories plus custom user categories.
- **Deterministic Financial Validation:** `Decimal.js` and `BigInt` micro-unit (`10^-4`) cross-checks flag arithmetic mismatches, ambiguous dates/currencies, and missing fields without ever auto-verifying AI output.
- **Human Verification Workspace (`/expenses/[id]`):** Split-screen original document preview (`ImagePreview` + lazy-loaded `PdfPreview`) alongside editable fields, line items, optimistic concurrency (`revision`), and revision history.
- **Intelligent Duplicate Detection:** Combines exact SHA-256 file hashing with explainable transaction-level similarity (normalized merchant, currency-matched amount, date proximity, receipt number) and side-by-side resolution.
- **Immutable Expense Reports (`/reports`):** 5-step guided Report Builder creating immutable `LIQ-YYYY-NNNN` snapshots and exporting reconciling **PDF** (`jsPDF` + `jspdf-autotable`), **Excel** (`ExcelJS`), and **CSV** files with formula-injection protection.
- **Financial Analytics (`/analytics`):** Multi-period spending trends (`Recharts`), category & merchant breakdowns, tax completeness (including CGST/SGST/IGST when recorded), operational job metrics, statistical MAD/IQR anomaly review, and explainable insights.

---

## System Architecture

```mermaid
flowchart TD
    U[User Browser] --> N[Next.js 16 App Router]
    N --> A[Supabase Auth & SSR Proxy]
    N --> S[Private Supabase Storage: receipts & reports]
    N --> E[Document Processing Pipeline]
    E -->|Digital PDF| P[unpdf Text Extractor]
    E -->|Image / Scanned PDF| G[Google Gemini Structured Extraction]
    E -.->|Optional Fallback| O[External Sanjevani OCR Service]
    G --> V[Decimal.js Deterministic Validation]
    P --> V
    V --> H[Human Verification & Duplicate Resolution]
    H --> DB[(Supabase PostgreSQL + RLS)]
    DB --> R[Immutable Report Snapshots & Analytics]
    R --> X[PDF, Excel & CSV Exports]
```

## Technical Workflow

```mermaid
flowchart LR
    U[Receipt Uploaded] --> FV[Magic-Byte & Size Validation]
    FV -->|Invalid| ERR1[Rejected with Validation Error]
    FV -->|Valid| SHA[SHA-256 Exact Duplicate Check]
    SHA -->|Exact Match| DUP1[Flagged as Duplicate]
    SHA -->|Unique| JOB[Acquire Processing Job]
    JOB --> EXT[Gemini / PDF Extraction]
    EXT -->|Provider Error| FAIL[Retryable Failed Job]
    EXT -->|JSON Validated| VAL[Financial Consistency Check]
    VAL --> SIM[Transaction Similarity Check]
    SIM --> REV[Human Review Workspace]
    REV -->|Reject| REJ[Excluded from Totals & Reports]
    REV -->|Verify| VER[Verified Expense]
    VER --> RPT[Report Builder Selection]
    RPT --> FIN[Immutable Report Finalization]
    FIN --> EXP[PDF, Excel & CSV Exports]
    VER --> ANA[Financial Analytics & Insights]
```

---

## Technology Stack

- **Framework:** Next.js 16 (App Router, React 19, TypeScript strict mode)
- **Styling & UI:** Tailwind CSS, shadcn/ui, Lucide React, Motion
- **Backend & Database:** Next.js Route Handlers, Server Actions, Zod, Supabase PostgreSQL (12 migrations + RLS), Supabase Auth, Private Supabase Storage
- **AI & Document Processing:** Google Gemini (`@google/genai`), `unpdf`, `pdfjs-dist`
- **Financials, Charts & Exports:** `decimal.js`, `date-fns`, Recharts, `jsPDF`, `jsPDF-AutoTable`, `ExcelJS`
- **Deployment Target:** Vercel (see [docs/deployment.md](docs/deployment.md))

---

## Security & Privacy

- **Row Level Security (RLS):** Enabled on all private tables (`profiles`, `receipts`, `processing_jobs`, `expenses`, `expense_items`, `expense_duplicate_candidates`, `expense_revisions`, `reports`, `report_items`, `activity_logs`, `analytics_insights`).
- **Least-Privilege Database Grants:** `anon` has zero table/RPC privileges; `activity_logs` is `SELECT`-only (append-only via `log_user_activity`); `expense_revisions` is `SELECT + INSERT` only; explicit `EXECUTE` granted only to 9 application RPCs.
- **Immutable Report Snapshots:** PostgreSQL triggers (`trg_prevent_finalized_report_snapshot_mutation`, `trg_prevent_finalized_report_delete`) block tampering with finalized reports.
- **Browser & API Hardening:** CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS, Referrer-Policy, Permissions-Policy (`next.config.ts`), PostgreSQL-backed sliding-window rate limiting (`src/lib/security/rate-limit.ts`), untrusted-document prompt isolation, and CSV/Excel formula-injection neutralization.

---

## Measured Local Performance Benchmarks

Measured locally on synthetic datasets (`npm test`, Node.js v24, Windows 11):
- **Analytics aggregation (1,000 expenses):** `7 ms`
- **Report export (100 expenses):** PDF `40,628 B` (`87 ms`, 12 pages) | Excel `19,428 B` (`21 ms`) | CSV `21,588 B` (`< 1 ms`)

*Note: Local measurements do not represent deployed production latencies.*

---

## Local Installation & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and populate your credentials:
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
NEXT_PUBLIC_APP_URL=http://localhost:3000
OCR_SERVICE_URL=
OCR_SERVICE_API_KEY=
```

### 3. Apply Supabase Migrations
```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push --remote
```

### 4. Run Development Server & Verification
```bash
npm run dev
npm test
npm run lint
npx tsc --noEmit
npm run build
```

---

## Project Structure

```text
LedgerIQ/
├── demo/receipts/          # 9 synthetic demonstration receipt PDFs + README
├── docs/                   # Architecture, security, deployment & hackathon docs
├── public/                 # Branding assets & PDF.js worker
├── src/
│   ├── app/                # App Router pages ((marketing), (auth), (workspace), api/)
│   ├── components/         # Shared UI & layout components
│   ├── constants/          # App, upload & extraction configuration
│   ├── features/           # auth, dashboard, receipts, extraction, expenses, reports, analytics
│   ├── lib/                # Supabase SSR clients, AI client/prompts, security, validations
│   └── types/              # Generated Supabase database types
└── supabase/migrations/    # 12 version-controlled PostgreSQL migrations
```

---

## Known Limitations & Future Scope

- **Known Limitations:** Reports are single-currency per report (no automatic FX conversion); standard Helvetica PDF fonts render ISO currency codes (`INR`, `USD`) instead of non-ASCII glyphs (`₹`); duplicate detection and anomaly thresholds are heuristic and require human confirmation; `npm audit` reports 2 high transitive vulnerabilities in `exceljs` (`archiver` → `unzipper`), mitigated by in-memory workbook generation without disk extraction.
- **Future Scope:** Organization/team approval workflows, multi-currency FX conversion, direct accounting integrations (QuickBooks, Xero, Tally), and mobile capture.

---

## Documentation Index

- [Database Architecture](docs/database-architecture.md)
- [Production Deployment Guide](docs/deployment.md)
- [Production Readiness & Security Audit](docs/production-readiness.md)
- [Expense Verification & Duplicate Detection](docs/expense-verification.md)
- [Report Generation & Exports](docs/report-generation.md)
- [Analytics Architecture](docs/analytics-architecture.md)
- [Sanjevani Integration & Attribution](docs/sanjevani-integration.md)
- [Hackathon Demo Script](docs/demo-script.md) | [Pitch Deck](docs/pitch-deck-content.md) | [Judges Q&A](docs/judges-qa.md) | [Submission](docs/hackathon-submission.md)

## Attribution

Upload configuration, retry classification, Indian GSTIN regex awareness, and insight-card layout patterns were adapted from [Sanjevani](https://github.com/nishit546/Sanjevani) (MIT License), with all healthcare logic removed and all LedgerIQ TypeScript, Supabase, Gemini, reporting, and analytics implementations built independently.
