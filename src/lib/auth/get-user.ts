import "server-only";

import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Returns the verified authenticated Supabase user for the current request,
 * or null if unauthenticated or if Supabase is not configured.
 * Cached per-request via React `cache()` to avoid redundant auth calls.
 */
export const getAuthenticatedUser = cache(async (): Promise<User | null> => {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
});
