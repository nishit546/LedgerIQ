# LedgerIQ — Edvinci AI Hackathon 2026 Submission

- **Project Name:** LedgerIQ
- **Tagline:** Intelligence behind every expense.
- **GitHub Repository:** https://github.com/nishit546/LedgerIQ
- **Live Deployment URL:** https://ledger-iq-kappa.vercel.app/ (see `docs/deployment/deployment.md`)
- **Demo Video URL:** *To be added after recording (`docs/hackathon/demo-video-storyboard.md`)*
- **Team / Contributors:** *Add team member names & roles prior to final portal submission*

---

## Short Description
LedgerIQ transforms piles of receipt images and PDFs into structured, validated, human-verified, and downloadable expense reports (PDF, Excel, CSV) with intelligent duplicate detection and financial analytics.

## Problem Statement
Turn a pile of receipts into a finished expense report—eliminating manual data entry, arithmetic mistakes, missing tax details, and duplicate reimbursement claims.

## Proposed Solution & Key Features
1. **Bulk Receipt Ingestion (`/receipts`):** Drag-and-drop JPEG/PNG/WebP/PDF uploads directly to private Supabase Storage with magic-byte validation and SHA-256 exact duplicate detection.
2. **Multimodal AI Extraction:** Server-side Gemini (`gemini-3.8-flash` / `2.5-flash`) + `unpdf` extraction into strict Zod schemas, followed by deterministic `Decimal.js` / `BigInt` financial consistency checks.
3. **Human Verification & Duplicate Detection (`/expenses`):** Split-screen document preview alongside editable fields and line items, optimistic concurrency (`revision`), and explainable transaction-level duplicate comparison.
4. **Immutable Report Generation (`/reports`):** 5-step Report Builder creating immutable `LIQ-YYYY-NNNN` snapshots and exporting reconciling PDF (`jsPDF`), multi-sheet Excel (`ExcelJS`), and formula-safe CSV files.
5. **Financial Analytics (`/analytics`):** Verified spending trends (`Recharts`), category & merchant breakdowns, tax completeness, operational pipeline metrics, and statistical MAD/IQR anomaly review.

## Technology Stack
Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, Private Storage), Google Gemini (`@google/genai`), Decimal.js, Zod, Recharts, jsPDF, ExcelJS, `unpdf`.

## Attribution & Pre-Existing Code Disclosure
Architectural patterns for upload configuration, retry classification, Indian GSTIN regex awareness, and insight-card layout concepts were adapted from `https://github.com/nishit546/Sanjevani` (MIT License), with all healthcare logic removed and all LedgerIQ TypeScript/Next.js/Supabase/Gemini/Reporting/Analytics code written independently (documented in `docs/architecture/sanjevani-integration.md`).

> **Manual Confirmation Checklist:** Verify official Edvinci AI Hackathon 2026 submission deadline, video length limit, and team member details before submitting on the hackathon portal.
