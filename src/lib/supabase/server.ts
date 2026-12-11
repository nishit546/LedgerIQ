import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, requireSupabasePublicEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";
import type { TypedSupabaseClient } from "@/lib/supabase/types";

/**
 * Creates a request-scoped Supabase server client for Server Components,
 * Route Handlers, and Server Actions. Never shares sessions across requests.
 */
export async function createSupabaseServerClient(): Promise<TypedSupabaseClient> {
  const { url, publishableKey } = requireSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where mutating cookies is not allowed.
          // Middleware/Route Handlers handle session cookie refreshes.
        }
      },
    },
  });
}

/**
 * Returns null instead of throwing when Supabase environment variables are not
 * configured yet (used by health checks and optional diagnostics).
 */
export async function tryCreateSupabaseServerClient(): Promise<TypedSupabaseClient | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  return createSupabaseServerClient();
}
