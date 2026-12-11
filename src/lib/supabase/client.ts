"use client";

import { createBrowserClient } from "@supabase/ssr";
import { z } from "zod";
import type { Database } from "@/types/database.types";
import type { TypedSupabaseClient } from "@/lib/supabase/types";

const browserSupabaseEnvSchema = z.object({
  url: z
    .string()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL")
    .min(1, "NEXT_PUBLIC_SUPABASE_URL is required"),
  publishableKey: z
    .string()
    .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required"),
});

let browserClient: TypedSupabaseClient | undefined;

/**
 * Creates (or returns) a browser Supabase client using public configuration.
 * Respects Row Level Security and never uses privileged credentials.
 */
export function createSupabaseBrowserClient(): TypedSupabaseClient {
  if (!browserClient) {
    const { url, publishableKey } = browserSupabaseEnvSchema.parse({
      url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "",
      publishableKey:
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "",
    });
    browserClient = createBrowserClient<Database>(url, publishableKey);
  }
  return browserClient;
}
