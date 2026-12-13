# LedgerIQ — 3-Minute Live Demo Script

## 0:00 – 0:25 | Opening & Problem Statement
- **Screen:** Landing Page (`/`)
- **Narration:** "At the end of every month or business trip, turning a pile of crumpled receipts, restaurant GST bills, and PDF invoices into an accurate expense report means tedious manual entry, missing tax details, and accidental duplicate claims. **LedgerIQ** turns a pile of receipts into a finished, verified expense report."

## 0:25 – 0:55 | Bulk Receipt Upload & Private Storage
- **Screen:** `/receipts`
- **Action:** Drag and drop 3 synthetic receipts from `demo/receipts/` (`01_restaurant_gst_receipt.pdf`, `02_transportation_receipt.pdf`, and `07_exact_duplicate_copy.pdf`).
- **Narration:** "Files are validated client- and server-side by magic bytes and SHA-256 hash. Notice `07_exact_duplicate_copy.pdf` is immediately flagged as an exact duplicate before we ever spend an AI token, while the others upload directly to private Supabase Storage."

## 0:55 – 1:30 | AI Extraction & Categorization
- **Screen:** `/receipts` → click **Extract**
- **Narration:** "Clicking Extract invokes our server-side Gemini multimodal pipeline. It extracts merchant name, transaction date, currency, subtotal, CGST/SGST tax breakdown, and line items into strict Zod-validated JSON, then runs deterministic arithmetic checks and maps the expense to one of 15 categories."

## 1:30 – 2:10 | Human Verification & Duplicate Detection
- **Screen:** `/expenses/[id]`
- **Action:** Show split-screen original PDF preview alongside editable financial fields, open duplicate comparison if present, and click **Verify Expense**.
- **Narration:** "AI never auto-approves financial records. In the split-screen review workspace, users verify extracted numbers against the original document, resolve any duplicate candidates side-by-side, and explicitly verify the expense."

## 2:10 – 2:40 | Immutable Report Finalization & Exports
- **Screen:** `/reports/new` → `/reports/[id]`
- **Action:** Select verified expenses, preview report, click **Finalize**, and download **PDF**, **Excel**, and **CSV**.
- **Narration:** "From verified expenses, LedgerIQ compiles an immutable report snapshot with a unique `LIQ-2026-NNNN` reference and exports reconciling PDF, multi-sheet Excel, and formula-safe CSV files."

## 2:40 – 3:00 | Financial Analytics & Closing
- **Screen:** `/analytics`
- **Narration:** "Finally, the Analytics workspace gives users verified spending trends, category and merchant breakdowns, tax completeness, and statistical outlier detection—all isolated per user with PostgreSQL Row Level Security. That's **LedgerIQ**: intelligence behind every expense."
