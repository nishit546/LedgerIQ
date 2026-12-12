import type { AllowedReceiptMimeType } from "@/constants/upload-config";

export type UploadQueueStatus =
  | "selected"
  | "validating"
  | "ready"
  | "uploading"
  | "uploaded"
  | "duplicate"
  | "failed"
  | "cancelled";

export interface DuplicateMatchInfo {
  id: string;
  originalFilename: string;
  uploadedAt: string;
  status: string;
}

export interface UploadQueueItem {
  localId: string;
  file: File;
  originalFilename: string;
  fileSize: number;
  mimeType: AllowedReceiptMimeType | string;
  fileHash: string | null;
  pageCount: number | null;
  previewUrl: string | null;
  validationError: string | null;
  progress: number;
  status: UploadQueueStatus;
  errorMessage: string | null;
  retryCount: number;
  retryable: boolean;
  duplicateMatch: DuplicateMatchInfo | null;
  receiptId: string | null;
}

export interface UploadBatchSummary {
  total: number;
  uploading: number;
  uploaded: number;
  failed: number;
  duplicates: number;
}
