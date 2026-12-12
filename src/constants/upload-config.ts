export const UPLOAD_CONFIG = {
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB
  maxFilesPerBatch: 20,
  maxBatchSizeBytes: 100 * 1024 * 1024, // 100 MB combined batch limit
  maxConcurrentUploads: 3,
  maxRetryAttempts: 2,
  signedUrlTtlSeconds: 300, // 5 minutes
  storageBucket: "receipts",
  allowedMimeTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ] as const,
  allowedExtensions: [".jpg", ".jpeg", ".png", ".webp", ".pdf"] as const,
} as const;

export type AllowedReceiptMimeType =
  (typeof UPLOAD_CONFIG.allowedMimeTypes)[number];
