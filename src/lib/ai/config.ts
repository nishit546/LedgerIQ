import "server-only";

import { z } from "zod";
import { EXTRACTION_CONFIG } from "@/constants/extraction-config";

const geminiEnvSchema = z.object({
  apiKey: z.string().trim().min(1, "GEMINI_API_KEY is not configured."),
  model: z.string().trim().min(1),
});

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function requireGeminiConfig(): GeminiConfig {
  return geminiEnvSchema.parse({
    apiKey: process.env.GEMINI_API_KEY?.trim() ?? "",
    model:
      process.env.GEMINI_MODEL?.trim() || EXTRACTION_CONFIG.defaultGeminiModel,
  });
}

export function getOptionalOcrFallbackConfig(): {
  url: string;
  apiKey: string | null;
} | null {
  const url = process.env.OCR_SERVICE_URL?.trim();
  if (!url) return null;
  return {
    url,
    apiKey: process.env.OCR_SERVICE_API_KEY?.trim() || null,
  };
}
