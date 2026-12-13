# Sanjevani Reference & Integration Notes

This document records the exact files inspected in `https://github.com/nishit546/Sanjevani.git` (MIT License, Copyright (c) 2026 Rachit Kakkad), what was adapted for LedgerIQ, and what was intentionally excluded.

---

## 1. Files Inspected

### Frontend
- `frontend/src/constants/uploadConfig.js`
- `frontend/src/utils/fileValidation.js`
- `frontend/src/hooks/useFileUpload.js`
- `frontend/src/components/upload/UploadZone.jsx`
- `frontend/src/components/upload/ProcessTimeline.jsx`

### Backend & OCR Service
- `backend/src/middlewares/upload.js`
- `backend/src/services/ocr.service.js`
- `ocr-service/requirements.txt`
- `ocr-service/app/services/ocr_service.py`
- `ocr-service/app/utils/image_preprocess.py`
- `ocr-service/app/utils/noise_filter.py`
- `ocr-service/app/utils/validators.py`
- `ocr-service/tests/test_ocr_resilience.py`

---

## 2. Logic Adapted or Reused

- **Centralized Upload Constants (`UPLOAD_CONFIG`):** Adapted centralized size, MIME, and error-message patterns into `src/constants/upload-config.ts` (expanded to 10 MB/file, 20 files/batch, 100 MB combined batch, 3 concurrent uploads).
- **Drag-and-Drop & Object URL Cleanup:** Adapted `UploadZone` and `useFileUpload` into `react-dropzone` + `useReceiptUpload` with bounded concurrency and `URL.revokeObjectURL()` cleanup.
- **Processing Timeline:** Adapted the stage-based timeline concept into `src/features/receipts/components/processing-timeline.tsx` backed by real `receipts` timestamps and statuses.
- **Transient Retry Classification:** Adapted retryable vs. non-retryable error classification from `ocr.service.js` into `upload.service.ts` and `src/lib/ai/errors.ts`.
- **Indian Financial Noise & Validation Rules:** Adapted Indian GSTIN pattern awareness (`\d{2}[A-Z]{5}\d{4}[A-Z]\d[Zz][A-Z\d]`), separation of reference/phone IDs from totals, tolerance-based sum cross-checking, and strict PDF page caps (`test_ocr_resilience.py`).

---

## 3. Logic Not Applicable / Excluded

- All healthcare terminology, medical billing rules, patient identifiers, and sample medical bills were excluded.
- `multer` disk storage in `backend/src/middlewares/upload.js` was replaced with direct-to-Supabase-Storage signed uploads (`XMLHttpRequest` `PUT`).
- Heavy Python dependencies (`torch`, `easyocr`, `opencv-python-headless`, `pytesseract`, `pdf2image`) were **not** bundled into Next.js/Vercel; instead, LedgerIQ uses Gemini 2.5 Flash + `unpdf` with an optional external `OCR_SERVICE_URL` fallback adapter.

---

## 4. Phase 09 Inspection (PDF & Report Generation)

During Phase 09, `backend/package.json`, `frontend/package.json`, `ingestion/requirements.txt`, and `frontend/src/components/reports/ReportsPage.jsx` in `nishit546/Sanjevani` were inspected:
- `ingestion/requirements.txt` contains `camelot-py`, `pdfplumber`, `pandas`, and `openpyxl` for *parsing/ingesting* input documents, not generating financial reports.
- `frontend/src/components/reports/ReportsPage.jsx` is a React UI view (`CurrentBillCard`, `HistoryList`, `AnalyticsCharts`, `InsightsPanel`) with no PDF/Excel/CSV report generation utilities.
- Consequently, LedgerIQ's Phase 09 reporting engine (`jsPDF`, `jspdf-autotable`, `ExcelJS`, and CSV exporter) was designed and implemented independently in TypeScript.

---

## 5. Phase 10 Inspection (Analytics & Insights)

During Phase 10, `frontend/src/components/upload/AnalyticsCharts.jsx` and `frontend/src/components/upload/InsightsPanel.jsx` in `nishit546/Sanjevani` were inspected:
- `AnalyticsCharts.jsx` renders custom animated SVG bars/lines/areas hardcoded to ₹ formatting and medical overcharge metrics.
- `InsightsPanel.jsx` demonstrates a structured insight-card pattern (`type`, `icon`, `title`, `description`), but its rules are specific to hospital bills and medicine overcharges (`totalOvercharge`, `hospitalName`, `medicineOvercharges`).
- LedgerIQ adapts only the structured insight-card UI concept and implements its own Recharts visualizations, `Decimal.js` multi-currency aggregations, statistical MAD/IQR anomaly detection, and operational job analytics independently without any healthcare logic.

---

## 6. Licensing & Attribution

Sanjevani is licensed under the MIT License (`Copyright (c) 2026 Rachit Kakkad`). LedgerIQ implements original TypeScript equivalents tailored to Next.js App Router, Supabase RLS/Storage, and `@google/genai`.
