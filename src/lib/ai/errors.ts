export type AiErrorCode =
  | "AI_NOT_CONFIGURED"
  | "AI_RATE_LIMITED"
  | "AI_QUOTA_EXHAUSTED"
  | "AI_TIMEOUT"
  | "AI_MODEL_UNAVAILABLE"
  | "AI_SAFETY_REFUSAL"
  | "AI_MALFORMED_RESPONSE"
  | "AI_UNSUPPORTED_DOCUMENT"
  | "AI_PROVIDER_ERROR";

export class AiExtractionError extends Error {
  code: AiErrorCode;
  retryable: boolean;
  retryAfterMs?: number;

  constructor(
    code: AiErrorCode,
    message: string,
    retryable = false,
    retryAfterMs?: number
  ) {
    super(message);
    this.code = code;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

export function classifyGeminiError(err: unknown): AiExtractionError {
  if (err instanceof AiExtractionError) {
    return err;
  }

  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();

  if (lower.includes("gemini_api_key") || lower.includes("api key not valid")) {
    return new AiExtractionError(
      "AI_NOT_CONFIGURED",
      "Gemini API credentials are missing or invalid.",
      false
    );
  }

  if (lower.includes("quota") || lower.includes("billing")) {
    return new AiExtractionError(
      "AI_QUOTA_EXHAUSTED",
      "AI provider quota exhausted. Please check your Gemini API billing or quota.",
      false
    );
  }

  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("resource_exhausted")) {
    return new AiExtractionError(
      "AI_RATE_LIMITED",
      "AI provider rate limit reached. Retrying shortly.",
      true,
      3000
    );
  }

  if (lower.includes("timeout") || lower.includes("aborted") || lower.includes("etimedout")) {
    return new AiExtractionError(
      "AI_TIMEOUT",
      "AI extraction timed out. You can retry processing.",
      true
    );
  }

  if (lower.includes("model") && (lower.includes("not found") || lower.includes("404"))) {
    return new AiExtractionError(
      "AI_MODEL_UNAVAILABLE",
      "Configured Gemini model is unavailable.",
      false
    );
  }

  if (lower.includes("safety") || lower.includes("blocked")) {
    return new AiExtractionError(
      "AI_SAFETY_REFUSAL",
      "Document was rejected by provider safety filters.",
      false
    );
  }

  if (lower.includes("500") || lower.includes("503") || lower.includes("unavailable")) {
    return new AiExtractionError(
      "AI_PROVIDER_ERROR",
      "Temporary AI provider error. Please retry.",
      true
    );
  }

  return new AiExtractionError(
    "AI_PROVIDER_ERROR",
    "AI extraction failed to process this document.",
    true
  );
}
