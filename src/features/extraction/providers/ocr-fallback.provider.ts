import "server-only";

import { getOptionalOcrFallbackConfig } from "@/lib/ai/config";
import { AiExtractionError } from "@/lib/ai/errors";
import type { AllowedReceiptMimeType } from "@/constants/upload-config";

export interface OcrFallbackResult {
  rawOcrText: string;
  ocrConfidence: number | null;
  engine: string;
  durationMs: number;
}

/**
 * Optional adapter for an independently deployed Sanjevani-compatible OCR service
 * (`OCR_SERVICE_URL`). Never required for the primary Gemini workflow.
 */
export async function extractRawTextWithOcrFallback(params: {
  bytes: Uint8Array;
  mimeType: AllowedReceiptMimeType;
  filename: string;
}): Promise<OcrFallbackResult> {
  const config = getOptionalOcrFallbackConfig();
  if (!config) {
    throw new AiExtractionError(
      "AI_NOT_CONFIGURED",
      "Optional OCR fallback service is not configured (OCR_SERVICE_URL).",
      false
    );
  }

  const startedAt = Date.now();
  const formData = new FormData();
  const copy = new Uint8Array(params.bytes.byteLength);
  copy.set(params.bytes);
  const blob = new Blob([copy], { type: params.mimeType });
  formData.append("file", blob, params.filename);

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (config.apiKey) {
    headers["Authorization"] = `Bearer ${config.apiKey}`;
  }

  const response = await fetch(config.url, {
    method: "POST",
    headers,
    body: formData,
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new AiExtractionError(
      "AI_PROVIDER_ERROR",
      `Optional OCR service returned HTTP ${response.status}.`,
      response.status >= 500
    );
  }

  const json = (await response.json()) as {
    success?: boolean;
    data?: {
      raw_text?: string;
      ocr_confidence?: number;
      engine?: string;
    };
    error?: string;
  };

  if (!json.success || !json.data?.raw_text) {
    throw new AiExtractionError(
      "AI_MALFORMED_RESPONSE",
      json.error ?? "OCR fallback service did not return readable text.",
      false
    );
  }

  return {
    rawOcrText: json.data.raw_text,
    ocrConfidence:
      typeof json.data.ocr_confidence === "number"
        ? json.data.ocr_confidence
        : null,
    engine: json.data.engine ?? "external_ocr",
    durationMs: Date.now() - startedAt,
  };
}
