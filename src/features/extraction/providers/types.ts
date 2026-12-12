import type { AllowedReceiptMimeType } from "@/constants/upload-config";
import type { ExtractionProviderOutput } from "@/features/extraction/types/extraction.types";

export interface DocumentExtractionRequest {
  bytes: Uint8Array;
  mimeType: AllowedReceiptMimeType;
  availableCategories: string[];
  extractedPdfText?: string | null;
  pageCount?: number | null;
}

export interface ExtractionProvider {
  name: string;
  extract(req: DocumentExtractionRequest): Promise<ExtractionProviderOutput>;
}
