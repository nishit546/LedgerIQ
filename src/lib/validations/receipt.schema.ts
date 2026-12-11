import { z } from "zod";
import { PROCESSING_LIMITS } from "@/constants/app";

export const ALLOWED_RECEIPT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const receiptStatusSchema = z.enum([
  "uploaded",
  "queued",
  "processing",
  "extracted",
  "needs_review",
  "verified",
  "failed",
  "duplicate",
]);

export const processingStatusSchema = z.enum([
  "pending",
  "processing",
  "completed",
  "failed",
  "cancelled",
]);

export const processingMethodSchema = z.enum([
  "gemini_vision",
  "local_ocr",
  "pdf_text_extraction",
  "hybrid_extraction",
]);

export const receiptMetadataSchema = z.object({
  original_filename: z.string().trim().min(1, "Filename is required").max(255),
  storage_path: z.string().trim().min(1, "Storage path is required"),
  mime_type: z.enum(ALLOWED_RECEIPT_MIME_TYPES),
  file_size: z
    .number()
    .int()
    .positive("File size must be positive")
    .max(
      PROCESSING_LIMITS.maxUploadSizeBytes,
      "File exceeds maximum allowed size of 10 MB"
    ),
  file_hash: z.string().trim().min(1).nullable().optional(),
  page_count: z.number().int().positive().nullable().optional(),
});

export type ReceiptMetadataInput = z.infer<typeof receiptMetadataSchema>;
