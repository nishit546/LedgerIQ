# LedgerIQ AI Extraction & Document Processing Architecture

This document describes the Phase 07 extraction pipeline, Gemini integration, PDF text extraction, financial validation, Sanjevani OCR evaluation, and security boundaries.

---

## 1. Extraction Pipeline Stages

1. **Authenticate & Authorize:** `POST /api/receipts/[id]/process` and `/retry` verify the session via `supabase.auth.getUser()` and check receipt ownership (`user_id = user.id`).
2. **Atomic Job Acquisition (`acquire_processing_job`):** Uses a `SECURITY DEFINER` RPC with `auth.uid()` and row locking (`FOR UPDATE`) to prevent concurrent duplicate processing, recover stale jobs (>180s), and block automatic reprocessing of `verified` receipts.
3. **Document Retrieval & Identification:** Downloads original bytes from private `receipts` Storage and re-validates magic bytes (`identifyReceiptDocument`).
4. **Strategy Selection:**
   - **Text-based PDFs:** `extractPdfTextServer` (`unpdf`) extracts page-bounded text (`maxPdfPages = 10`). If sufficient text exists (`>= 40 chars/page`), text is sent to Gemini (`pdf_text_extraction`).
   - **Scanned / Image-only PDFs:** Sent directly via Gemini multimodal document input (`gemini_pdf`).
   - **Images (JPEG, PNG, WebP):** Sent via Gemini multimodal vision (`gemini_vision`).
   - **Optional OCR Fallback (`OCR_SERVICE_URL`):** Used only if Gemini is unconfigured and an external Sanjevani-compatible OCR service URL is configured; preserves `raw_ocr_text` and marks `needs_review`.
5. **Structured Output & Anti-Injection (`@google/genai`):**
   - Uses `gemini-2.5-flash` (configurable via `GEMINI_MODEL`) with `responseMimeType: "application/json"`, native `responseSchema` (`Type`), `temperature: 0`, and explicit system instructions treating receipt text/images as untrusted data.
   - Validated on the server with `structuredExtractionSchema` (Zod).
6. **Deterministic Financial Validation & Categorization:**
   - `validateExtractedFinancialData` uses `BigInt` micro-unit (`10^-4`) arithmetic to check subtotal/tax/discount/charges against `totalAmount` without floating-point drift or overwriting printed totals.
   - `normalizeTransactionDate` & `normalizeCurrency` flag ambiguous dates (`DD/MM` vs `MM/DD`) and ambiguous symbols (`$`) for manual review.
   - `resolveAuthorizedCategory` maps `suggestedCategory` and merchant keywords strictly to authorized `categories` rows (falling back to `Uncategorized`).
7. **Trusted Persistence (`complete_processing_job`):**
   - Atomically writes `receipts` (`raw_ocr_text`, `extracted_data`, `extraction_metadata`, `status`), upserts one draft/needs_review `expenses` row per receipt (`uq_expenses_one_per_receipt`, protecting `verified` expenses), inserts ordered `expense_items`, updates `processing_jobs`, and records `extraction_completed` in `activity_logs`.

---

## 2. Sanjevani Repository Findings & Evaluation

Inspected `https://github.com/nishit546/Sanjevani.git` (MIT License):
- `ocr-service/requirements.txt` & `ocr_service.py`: Uses FastAPI + PyTorch CPU + EasyOCR + OpenCV + Tesseract + `pdf2image` (Poppler). Because this stack exceeds Vercel serverless bundle/runtime constraints, it is **not** embedded in Next.js; instead, `ocr-fallback.provider.ts` provides an optional HTTP adapter for an independently deployed service.
- `ocr-service/app/utils/noise_filter.py`: Adapted Indian GSTIN (`\d{2}[A-Z]{5}\d{4}[A-Z]\d[Zz][A-Z\d]`) recognition and strict separation of reference numbers/phone numbers from monetary totals.
- `ocr-service/app/utils/validators.py` & `tests/test_ocr_resilience.py`: Adapted post-extraction sum cross-checking with tolerance and strict PDF page limits (`maxPdfPages = 10`).

---

## 3. Privacy, Cost & Limitations

- Receipt content is only transmitted to the configured Gemini API when the user explicitly triggers extraction.
- `GEMINI_API_KEY` and `OCR_SERVICE_API_KEY` remain strictly server-side.
- Live Gemini extraction accuracy against real receipts has **not** been benchmarked in this workspace because `GEMINI_API_KEY` is not configured locally; deterministic unit tests cover date/currency normalization, BigInt validation, and category resolution using synthetic fixtures.
