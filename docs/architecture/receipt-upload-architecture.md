# LedgerIQ Receipt Upload & Document Management Architecture

This document covers the Phase 06 bulk receipt upload pipeline, storage security, SHA-256 duplicate detection, preview architecture, and Sanjevani reference analysis.

---

## 1. Upload Lifecycle

1. **Client Selection & Pre-Validation (`useReceiptUpload`):**
   - `ReceiptUploadZone` (`react-dropzone`) accepts JPEG, PNG, WebP, and PDF files (max 10 MB/file, 20 files/batch).
   - Each file is validated via magic-byte inspection (`validateReceiptFileBytes`), hashed with Web Crypto SHA-256 (`computeSha256Hex`), and (for PDFs) inspected lazily via `pdfjs-dist` for `pageCount`.
2. **Upload Initialization (`POST /api/receipts/upload/init`):**
   - Authenticates user via `supabase.auth.getUser()`.
   - Checks `receipts.file_hash` scoped to `user_id` for exact duplicates. If found and `!allowDuplicate`, returns `{ duplicate: true, existingReceipt }` so the user can skip or intentionally retain (`Keep anyway`).
   - Generates a `receiptId` and storage path `<user_id>/<receipt_id>/<uuid>-<sanitized_filename>`, then creates a signed upload URL via `supabase.storage.from("receipts").createSignedUploadUrl()`.
3. **Direct-to-Storage Transfer (`uploadFileToSignedUrl`):**
   - Uploads directly from browser to Supabase Storage via `XMLHttpRequest` (`PUT`), reporting real byte-level progress (`xhr.upload.onprogress`) and supporting real cancellation (`xhr.abort()`).
   - Bounded concurrency (`maxConcurrentUploads = 3`) ensures unrelated files keep uploading if one fails.
4. **Trusted Verification & Persistence (`POST /api/receipts/upload/complete`):**
   - Verifies path ownership (`<user_id>/<receipt_id>/...`), checks idempotency (`getReceiptByIdForUser`), downloads uploaded bytes from Storage, re-validates magic bytes and size, and computes the **authoritative server-side SHA-256 hash**.
   - Rejects and deletes invalid/corrupted objects; otherwise inserts into `public.receipts` (`status = 'uploaded'` or `'duplicate'`) and records `receipt_uploaded` / `duplicate_detected` via `public.log_user_activity()`.
5. **Cancellation & Cleanup (`POST /api/receipts/upload/abort`):**
   - Removes orphaned storage objects if the user cancels or finalization fails.

---

## 2. Sanjevani Reference Inspection & Adaptation

Inspected files from `https://github.com/nishit546/Sanjevani.git` (MIT License):
- `frontend/src/constants/uploadConfig.js` & `frontend/src/utils/fileValidation.js`: Adapted centralized upload configuration (`UPLOAD_CONFIG`) and structured validation errors; strengthened with magic-byte signature inspection and SHA-256 hashing.
- `frontend/src/components/upload/UploadZone.jsx` & `frontend/src/hooks/useFileUpload.js`: Adapted drag-and-drop workflow and object-URL cleanup patterns into `react-dropzone` + `useReceiptUpload` with bounded concurrency.
- `backend/src/middlewares/upload.js` & `backend/src/services/ocr.service.js`: Adapted transient vs. non-retryable error classification (`MAX_RETRY_ATTEMPTS`) for upload retries without routing large files through Node disk storage.
- `ocr-service/app/utils/image_preprocess.py` & `validators.py`: Reviewed OpenCV preprocessing and post-extraction checks; intentionally deferred OCR/Gemini extraction to Phase 07.

---

## 3. Security Boundaries & Retention

- All buckets (`receipts`, `reports`) remain private; previews and downloads use on-demand 5-minute signed URLs (`GET /api/receipts/[id]/preview`).
- Original uploaded documents are never replaced with compressed derivatives.
- `DELETE /api/receipts/[id]` and bulk `DELETE /api/receipts` verify ownership and block deletion (`409 Conflict`) if linked to a `verified` expense or any `report_items` row.
