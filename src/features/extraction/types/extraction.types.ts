export type ProcessingMethod =
  | "gemini_vision"
  | "gemini_pdf"
  | "pdf_text_extraction"
  | "ocr_fallback";

export interface ValidationFlag {
  code: string;
  severity: "info" | "warning" | "error";
  field?: string;
  message: string;
}

export interface TokenUsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

export interface ExtractionProviderOutput {
  processingMethod: ProcessingMethod;
  provider: string;
  modelName: string | null;
  rawOcrText: string | null;
  structuredData: import("../schemas/extraction.schema").StructuredExtraction | null;
  durationMs: number;
  tokenUsage?: TokenUsageMetadata;
  ocrConfidence?: number | null;
}
