import { z } from "zod";
import { UPLOAD_CONFIG } from "@/constants/upload-config";

export const allowedMimeTypeSchema = z.enum(UPLOAD_CONFIG.allowedMimeTypes);

export const sha256HexSchema = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{64}$/i, "Invalid SHA-256 hash");

export const uploadInitSchema = z.object({
  originalFilename: z
    .string()
    .trim()
    .min(1, "Filename is required")
    .max(255, "Filename is too long"),
  mimeType: allowedMimeTypeSchema,
  fileSize: z
    .number()
    .int()
    .positive("File cannot be empty")
    .max(
      UPLOAD_CONFIG.maxFileSizeBytes,
      "File exceeds maximum allowed size of 10 MB"
    ),
  fileHash: sha256HexSchema,
  pageCount: z.number().int().positive().max(500).nullable().optional(),
  allowDuplicate: z.boolean().optional().default(false),
});

export const uploadCompleteSchema = z.object({
  receiptId: z.string().uuid("Invalid receipt identifier"),
  storagePath: z.string().trim().min(1, "Storage path is required"),
  originalFilename: z.string().trim().min(1).max(255),
  mimeType: allowedMimeTypeSchema,
  fileSize: z
    .number()
    .int()
    .positive()
    .max(UPLOAD_CONFIG.maxFileSizeBytes),
  pageCount: z.number().int().positive().max(500).nullable().optional(),
  duplicateOf: z.string().uuid().nullable().optional(),
});

export const uploadAbortSchema = z.object({
  storagePath: z.string().trim().min(1, "Storage path is required"),
});

export const bulkDeleteReceiptsSchema = z.object({
  receiptIds: z
    .array(z.string().uuid())
    .min(1, "Select at least one receipt")
    .max(50, "Cannot delete more than 50 receipts at once"),
});

export type UploadInitInput = z.infer<typeof uploadInitSchema>;
export type UploadCompleteInput = z.infer<typeof uploadCompleteSchema>;
export type UploadAbortInput = z.infer<typeof uploadAbortSchema>;
