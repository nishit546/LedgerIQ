import "server-only";

import { GoogleGenAI } from "@google/genai";
import { requireGeminiConfig } from "@/lib/ai/config";

export function createGeminiClient(): {
  client: GoogleGenAI;
  model: string;
} {
  const { apiKey, model } = requireGeminiConfig();
  return {
    client: new GoogleGenAI({ apiKey }),
    model,
  };
}
