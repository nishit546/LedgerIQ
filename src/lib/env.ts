import { z } from "zod";

const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional().default(""),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(""),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default(""),
  NEXT_PUBLIC_APP_URL: z.string().optional().default("http://localhost:3000"),
});

const supabasePublicEnvSchema = z.object({
  url: z
    .string()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL")
    .min(1, "NEXT_PUBLIC_SUPABASE_URL is required"),
  publishableKey: z
    .string()
    .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type SupabasePublicEnv = z.infer<typeof supabasePublicEnvSchema>;

/**
 * Reads environment variables on the server without throwing when optional
 * third-party integrations (Supabase, Gemini) are not yet configured.
 */
export function getServerEnv(): ServerEnv {
  return serverEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
}

/**
 * Validates public Supabase configuration only when a Supabase client is created.
 * Throws a clear error if required environment variables are missing or invalid.
 */
export function requireSupabasePublicEnv(): SupabasePublicEnv {
  return supabasePublicEnvSchema.parse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "",
    publishableKey:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "",
  });
}

export type ServiceConfigStatus = "configured_untested" | "not_configured";

export function isSupabaseConfigured(): boolean {
  const result = supabasePublicEnvSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "",
    publishableKey:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "",
  });
  return result.success;
}

export function getServiceConfigurationStatus(): {
  supabase: ServiceConfigStatus;
  gemini: ServiceConfigStatus;
} {
  const env = getServerEnv();

  const geminiConfigured = env.GEMINI_API_KEY.trim().length > 0;

  return {
    supabase: isSupabaseConfigured() ? "configured_untested" : "not_configured",
    gemini: geminiConfigured ? "configured_untested" : "not_configured",
  };
}
