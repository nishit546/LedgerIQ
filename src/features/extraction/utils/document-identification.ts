import type { AllowedReceiptMimeType } from "@/constants/upload-config";
import { validateReceiptFileBytes } from "@/features/receipts/utils/file-validation";

export interface IdentifiedDocument {
  mimeType: AllowedReceiptMimeType;
  isPdf: boolean;
  isImage: boolean;
  byteLength: number;
}

export function identifyReceiptDocument(params: {
  bytes: Uint8Array;
  declaredMime: string;
  filename: string;
}): IdentifiedDocument {
  const result = validateReceiptFileBytes({
    bytes: params.bytes,
    fileSize: params.bytes.byteLength,
    mimeType: params.declaredMime,
    filename: params.filename,
  });

  if (!result.valid || !result.detectedMime) {
    throw new Error(
      result.error ?? "Document failed server-side format validation."
    );
  }

  return {
    mimeType: result.detectedMime,
    isPdf: result.detectedMime === "application/pdf",
    isImage: result.detectedMime.startsWith("image/"),
    byteLength: params.bytes.byteLength,
  };
}
