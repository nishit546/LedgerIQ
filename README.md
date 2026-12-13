<div align="center">

<img src="docs/assets/readme-banner.svg" alt="LedgerIQ — Intelligence behind every expense" width="100%" />

<br />
<br />

# LedgerIQ

**Intelligence behind every expense.**

An AI-powered financial document processing platform that transforms scattered receipt images and PDFs into structured, validated, and human-verified expense reports.

[Live Demo](https://ledger-iq-kappa.vercel.app/) · [Architecture Docs](docs/architecture/database-architecture.md) · [Deployment Guide](docs/deployment/deployment.md) · [Demo Receipts](demo/receipts/README.md)

<br />

[![CI](https://github.com/nishit546/LedgerIQ/actions/workflows/ci.yml/badge.svg)](https://github.com/nishit546/LedgerIQ/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-111827?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-0F172A?style=flat-square&logo=typescript&logoColor=3178C6)
![React](https://img.shields.io/badge/React-19-111827?style=flat-square&logo=react&logoColor=61DAFB)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-064E3B?style=flat-square&logo=supabase&logoColor=3ECF8E)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-Multimodal%20AI-059669?style=flat-square&logo=googlegemini&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-111827?style=flat-square&logo=vercel&logoColor=white)

</div>

---

## Overview

**LedgerIQ** is a full-stack financial document automation platform built for the **Edvinci AI Hackathon 2026**. It solves a practical operational bottleneck: turning a pile of unstructured receipt images and PDF invoices into a clean, audited, and submission-ready expense report—without sacrificing financial precision or human oversight.

---

## The Problem

Manual expense reporting breaks down when receipts arrive across emails, camera rolls, and multi-page PDFs:

- **Repetitive manual entry:** Re-typing merchant names, invoice numbers, dates, tax splits, and line items wastes time and introduces transcription errors.
- **Inconsistent financial math:** Handwritten or poorly formatted receipts often have mismatched subtotals, tax calculations, or missing currency indicators.
- **Accidental duplicate claims:** Re-uploading the same receipt or submitting overlapping charges leads to reimbursement disputes.
- **Fragile reporting:** Ad-hoc spreadsheets lack immutable audit trails, formula-injection safeguards, and consistent formatting.

## The Solution

LedgerIQ pairs **multimodal AI extraction** with **deterministic financial engineering** and **mandatory human verification**:

- **Zero AI auto-approval:** Extracted expenses always enter review (`needs_review` / `draft`) and are never marked `verified` automatically.
- **Micro-unit precision:** All monetary arithmetic uses `Decimal.js` and `BigInt` micro-units (`10^-4`) in TypeScript alongside `NUMERIC(14,4)` in PostgreSQL.
- **Explainable duplicate detection:** Combines exact SHA-256 file hashing with deterministic transaction-level similarity scoring (merchant, currency-matched amount, date proximity, receipt number).
- **Immutable report snapshots:** Finalized reports (`LIQ-YYYY-NNNN`) lock their line items and totals via PostgreSQL triggers and export reconciling PDF, Excel, and CSV files.

---

## Product Demonstration

<div align="center">
  <img src="docs/assets/workflow-animation.svg" alt="LedgerIQ 7-stage receipt-to-report pipeline" width="100%" />
</div>

> **Live Application:** [https://ledger-iq-kappa.vercel.app/](https://ledger-iq-kappa.vercel.app/)  
> **Screenshots & Synthetic Test Pack:** See [docs/screenshots/README.md](docs/screenshots/README.md) for the UI capture checklist and [demo/receipts/README.md](demo/receipts/README.md) for 9 synthetic test PDFs (GST invoices, duplicates, and missing-tax edge cases).

---

## Key Features

- **Bulk Receipt Uploads (`/receipts`):** Drag-and-drop JPEG, PNG, WebP, and PDF uploads directly to private Supabase Storage via signed URLs, with magic-byte inspection and SHA-256 deduplication.
- **PDF & Image Document Processing:** Digital PDFs extract text locally via `unpdf`; scanned PDFs and receipt images use Google Gemini multimodal understanding.
- **Gemini-Powered Structured Extraction:** Server-only `@google/genai` extraction into strict Zod schemas with prompt isolation marking document content as `UNTRUSTED DATA`.
- **Automatic Categorization:** Maps extracted merchants and line items across 15 seeded default categories plus user-defined custom categories.
- **Financial Validation:** Deterministic `Decimal.js` cross-checks verify `subtotal + tax - discount = total` and flag missing or inconsistent fields.
- **Intelligent Duplicate Detection:** Flags exact file duplicates (SHA-256) and transaction-level candidates with side-by-side comparison and resolution actions.
- **Human-in-the-Loop Verification (`/expenses/[id]`):** Split-screen document preview (`ImagePreview` + lazy-loaded `PdfPreview`) beside editable fields, line items, optimistic concurrency (`revision`), and revision history.
- **Professional PDF Reports (`/reports`):** Generates branded `LIQ-YYYY-NNNN` PDF reports (`jsPDF` + `jspdf-autotable`) with executive summaries, category breakdowns, and itemized tables.
- **Excel Workbook & CSV Exports:** Multi-sheet Excel (`ExcelJS`) and RFC 4180 CSV exports with spreadsheet formula-injection sanitization (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Financial Analytics (`/analytics`):** Multi-period spending trends (`Recharts`), category & merchant breakdowns, tax completeness (including CGST/SGST/IGST when recorded), MAD/IQR anomaly detection, and acknowledgeable insights.
- **Private Document Storage:** Private `receipts` and `reports` Supabase Storage buckets protected by user-scoped RLS folder policies and short-lived signed URLs.
- **Email & Google Authentication:** Supabase Auth supporting email/password login, password recovery, and Google Sign-In via PKCE (`/auth/callback`) with automatic profile provisioning.

---

## How It Works

```
Upload ──▶ Extract ──▶ Categorize ──▶ Validate ──▶ Verify ──▶ Report ──▶ Analyze
```

1. **Upload:** Files are hashed (SHA-256) in the browser, validated by magic bytes, and uploaded directly to private Supabase Storage.
2. **Extract:** A processing job is acquired atomically; `unpdf` or Google Gemini extracts merchant, date, currency, tax, and line items.
3. **Categorize:** Extracted records are mapped to the user's expense categories.
4. **Validate:** Deterministic arithmetic checks and transaction similarity scans flag discrepancies or potential duplicates.
5. **Verify:** Users inspect the original document side-by-side, edit fields if needed, resolve duplicates, and explicitly verify each expense.
6. **Report:** Verified, single-currency expenses are assembled into an immutable `LIQ-YYYY-NNNN` report snapshot and exported as PDF, Excel, or CSV.
7. **Analyze:** Verified expenses power spending trends, merchant/category breakdowns, tax completeness, and statistical anomaly alerts.

---

## System Architecture

```mermaid
flowchart TD
    U["User Browser (React 19 + shadcn/ui)"] --> N["Next.js 16 App Router & SSR Proxy"]
    N --> A["Supabase Auth (Email + Google PKCE)"]
    N --> S["Private Supabase Storage (receipts & reports)"]
    N --> E["Document Processing Pipeline"]
    E -->|Digital PDF| P["unpdf Text Extractor"]
    E -->|Image / Scanned PDF| G["Google Gemini Structured Extraction"]
    E -.->|Optional Fallback| O["Optional Sanjevani OCR Service"]
    G --> V["Decimal.js Deterministic Validation"]
    P --> V
    V --> D["SHA-256 & Similarity Duplicate Detection"]
    D --> H["Human Verification Workspace"]
    H --> DB[("Supabase PostgreSQL + RLS + Triggers")]
    DB --> R["Immutable Report Snapshots (LIQ-YYYY-NNNN)"]
    R --> X["PDF, Excel & CSV Exporters"]
    DB --> AN["Analytics & MAD/IQR Anomaly Engine"]
```

### Receipt Processing Workflow

```mermaid
flowchart LR
    U[Receipt Uploaded] --> FV[Magic-Byte & Size Check]
    FV -->|Invalid| ERR1[Validation Error]
    FV -->|Valid| SHA[SHA-256 Exact Hash Check]
    SHA -->|Match| DUP1[Flagged as Exact Duplicate]
    SHA -->|Unique| JOB[Acquire Processing Job]
    JOB --> EXT[unpdf / Gemini Extraction]
    EXT -->|Provider Error| FAIL[Retryable Failed Job]
    EXT -->|Zod Validated| VAL[Decimal.js Consistency Check]
    VAL --> SIM[Similarity Duplicate Scan]
    SIM --> REV[Human Verification Workspace]
    REV -->|Reject| REJ[Excluded from Totals & Reports]
    REV -->|Verify| VER[Verified Expense]
    VER --> RPT[Report Builder & Finalization]
    RPT --> EXP[PDF / Excel / CSV Export]
```

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & UI** | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, shadcn/ui, Lucide React, Motion |
| **Backend & Validation** | Next.js Route Handlers, Server Actions, Zod, React Hook Form, Sonner |
| **Database & Storage** | Supabase PostgreSQL (13 migrations + RLS), Supabase Auth, Private Supabase Storage |
| **AI & Document Processing** | Google Gemini (`@google/genai`), `unpdf`, `pdfjs-dist` |
| **Financials & Exports** | `decimal.js`, `date-fns`, Recharts, `jsPDF`, `jspdf-autotable`, `ExcelJS` |
| **CI & Deployment** | GitHub Actions, Vercel |

---

## AI Pipeline

- **Model & SDK:** Uses the official `@google/genai` SDK on the server (`import "server-only"`) with a configurable `GEMINI_MODEL` environment variable.
- **Digital PDF Optimization:** Extracts text locally with `unpdf` when sufficient text is present before invoking multimodal extraction.
- **Structured Output & Validation:** Responses are parsed against strict Zod schemas, normalized for dates and ISO currencies, and cross-checked with `Decimal.js`.
- **Optional OCR Fallback:** Supports an optional external Sanjevani OCR endpoint (`OCR_SERVICE_URL`), disabled by default so LedgerIQ runs standalone via Gemini + `unpdf`.

---

## Financial Integrity

- **Exact Arithmetic:** TypeScript calculations use `Decimal.js` and `BigInt` micro-units (`10^-4`); PostgreSQL stores amounts in `NUMERIC(14,4)`.
- **Human Approval Gate:** AI extraction never sets `status = 'verified'`; users must explicitly review and verify expenses before report inclusion.
- **Optimistic Concurrency:** Expense edits increment a `revision` counter and record audit entries in `expense_revisions`.
- **Immutable Report Snapshots:** PostgreSQL triggers (`trg_prevent_finalized_report_snapshot_mutation`, `trg_prevent_finalized_report_delete`) prevent altering or deleting finalized reports and their snapshotted items.

---

## Security

- **Row Level Security (RLS):** Enabled across all user-owned tables (`profiles`, `receipts`, `processing_jobs`, `expenses`, `expense_items`, `expense_duplicate_candidates`, `expense_revisions`, `reports`, `report_items`, `activity_logs`, `analytics_insights`).
- **Least-Privilege Grants:** `anon` has zero table/RPC privileges; `activity_logs` is `SELECT`-only (`log_user_activity` RPC appends); `expense_revisions` is `SELECT + INSERT` only; explicit `EXECUTE` is granted only to specific application RPCs.
- **Private Storage:** `receipts` and `reports` buckets are private and scoped by `(storage.foldername(name))[1] = auth.uid()::text`.
- **HTTP & API Hardening:** CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS, Referrer-Policy, Permissions-Policy (`next.config.ts`), PostgreSQL sliding-window rate limiting (`src/lib/security/rate-limit.ts`), and spreadsheet formula-injection sanitization.
- **Known Security Scope:** No system is claimed to be unconditionally secure; `npm audit` notes 2 high transitive vulnerabilities in `exceljs` (`archiver` → `unzipper`), mitigated because LedgerIQ only generates/reads workbooks in memory and never extracts untrusted archives to disk.

---

## Performance

Measured locally on synthetic datasets (`npm test`, Node.js v24, Windows 11):

| Benchmark | Measured Local Result | Notes |
| :--- | :--- | :--- |
| **Analytics aggregation (1,000 expenses)** | `7 ms` | In-memory summary, category, merchant & anomaly computation |
| **PDF report export (100 expenses)** | `87 ms` (`40,628 B`, 12 pages) | `jsPDF` + `jspdf-autotable` |
| **Excel report export (100 expenses)** | `21 ms` (`19,428 B`) | Multi-sheet `ExcelJS` workbook |
| **CSV report export (100 expenses)** | `< 1 ms` (`21,588 B`) | Formula-safe RFC 4180 CSV |

*Note: These are measured local results on synthetic data and do not represent universal deployed production latencies.*

---

## Getting Started

### Prerequisites

- Node.js `20+` (CI runs on Node.js `22`)
- A [Supabase](https://supabase.com) project
- A [Google Gemini API key](https://aistudio.google.com/)

### 1. Clone & Install

```bash
git clone https://github.com/nishit546/LedgerIQ.git
cd LedgerIQ
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

| Variable | Required | Scope | Description |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Public | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Public | Supabase publishable / anon key |
| `GEMINI_API_KEY` | Yes | Server-only | Google Gemini API key (never exposed to browser) |
| `GEMINI_MODEL` | Optional | Server-only | Gemini model ID (default in `.env.example`: `gemini-2.5-flash`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public | App origin (`http://localhost:3000` locally) |
| `OCR_SERVICE_URL` | Optional | Server-only | External Sanjevani OCR fallback endpoint |
| `OCR_SERVICE_API_KEY` | Optional | Server-only | API key for optional OCR fallback service |

### 3. Database Setup (Supabase)

Link your Supabase project and push the 13 version-controlled migrations without resetting existing data:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push --remote
```

Configure Supabase Authentication **Site URL** and **Redirect URLs** (`/auth/callback`, `/auth/confirm`, `/reset-password`). See [docs/deployment/deployment.md](docs/deployment/deployment.md) for Google OAuth setup.

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Testing

```bash
# Run automated unit & integration test suites (40 tests across 6 files)
npm test

# Lint & static type checking
npm run lint
npx tsc --noEmit

# Production build verification
npm run build
```

Verified baseline results:
- **Automated suite (`npm test`):** `40/40` passing across 6 test files
- **Live E2E integration suite:** `16/16` passing (authenticated workflow against Supabase + Gemini)
- **Direct DB security checks:** `6/6` passing (`anon` isolation, cross-user RLS, immutable reports)
- **Receipt deletion regression checks:** `9/9` passing

---

## Project Structure

```text
LedgerIQ/
├── .github/workflows/        # GitHub Actions CI (lint, typecheck, test, build)
├── demo/receipts/            # 9 synthetic demonstration receipt PDFs + guide
├── docs/
│   ├── architecture/         # Database, AI extraction, verification, reporting & analytics docs
│   ├── assets/               # Branded README banner & workflow SVG
│   ├── deployment/           # Vercel/Supabase deployment guide & security audit
│   ├── hackathon/            # Demo script, storyboard, pitch deck & judges Q&A
│   └── screenshots/          # Product screenshot checklist
├── public/
│   ├── branding/             # LedgerIQ SVG icons & light/dark wordmarks
│   └── pdf.worker.min.mjs    # PDF.js worker for client-side previews
├── src/
│   ├── app/                  # Next.js App Router ((marketing), (auth), (workspace), api/)
│   ├── components/           # Shared UI, layout & branding components
│   ├── constants/            # App, upload & extraction configuration
│   ├── features/             # auth, dashboard, receipts, extraction, expenses, reports, analytics, landing
│   ├── lib/                  # Supabase SSR clients, AI client/prompts, security, validations
│   ├── services/             # Core data-access services
│   ├── types/                # Generated Supabase database types
│   └── proxy.ts              # Next.js SSR auth session proxy
├── supabase/
│   ├── migrations/           # 13 version-controlled PostgreSQL migrations
│   ├── config.jsonc          # Supabase CLI project configuration
│   └── seed.sql              # Default seed data
├── .env.example              # Environment variable template
├── .gitignore                # Excludes .env*, .local/, build & test artifacts
└── package.json
```

---

## Documentation

| Category | Documents |
| :--- | :--- |
| **Architecture** | [Database](docs/architecture/database-architecture.md) · [Auth](docs/architecture/authentication.md) · [Dashboard](docs/architecture/dashboard-architecture.md) · [Receipt Upload](docs/architecture/receipt-upload-architecture.md) · [AI Extraction](docs/architecture/ai-extraction-architecture.md) · [Verification](docs/architecture/expense-verification.md) · [Reports](docs/architecture/report-generation.md) · [Analytics](docs/architecture/analytics-architecture.md) |
| **Deployment & Security** | [Deployment Guide](docs/deployment/deployment.md) · [Production Readiness & Security Audit](docs/deployment/production-readiness.md) |
| **Hackathon** | [Submission](docs/hackathon/hackathon-submission.md) · [Demo Script](docs/hackathon/demo-script.md) · [Storyboard](docs/hackathon/demo-video-storyboard.md) · [Pitch Deck](docs/hackathon/pitch-deck-content.md) · [Judges Q&A](docs/hackathon/judges-qa.md) |
| **Attribution** | [Sanjevani Integration & Attribution](docs/architecture/sanjevani-integration.md) |

---

## Hackathon

Built for **Edvinci AI Hackathon 2026** — *"Turn a pile of receipts into a finished expense report."*

---

## Known Limitations & Future Scope

- **Known Limitations:** Reports are single-currency per report (no automatic FX conversion); standard PDF fonts render ISO currency codes (`INR`, `USD`) instead of non-ASCII glyphs (`₹`); duplicate detection and anomaly thresholds are heuristic and require human confirmation.
- **Future Scope:** Organization/team approval hierarchies, multi-currency FX conversion, direct accounting integrations (QuickBooks, Xero, Tally), and mobile camera capture.

---

## Attribution

Upload configuration, retry classification, Indian GSTIN regex awareness, and insight-card layout patterns were adapted from [Sanjevani](https://github.com/nishit546/Sanjevani) (MIT License), with all healthcare logic removed and all LedgerIQ TypeScript, Next.js, Supabase, Gemini, reporting, and analytics implementations built independently. See [docs/architecture/sanjevani-integration.md](docs/architecture/sanjevani-integration.md).

---

## Contributors

- **Nishit** ([@nishit546](https://github.com/nishit546)) — Creator & Full-Stack Engineer
