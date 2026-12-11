import "server-only";

import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/auth/get-user";
import type { DbRow } from "@/lib/supabase/types";

export interface AuthenticatedUserProfile {
  user: User;
  profile: DbRow<"profiles"> | null;
}

/**
 * Fetches the verified user and their `public.profiles` record via RLS.
 */
export const getCurrentUserProfile = cache(
  async (): Promise<AuthenticatedUserProfile | null> => {
    const user = await getAuthenticatedUser();
    if (!user) {
      return null;
    }

    const supabase = await tryCreateSupabaseServerClient();
    if (!supabase) {
      return { user, profile: null };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "id, full_name, avatar_url, preferred_currency, timezone, created_at, updated_at"
      )
      .eq("id", user.id)
      .maybeSingle();

    return { user, profile: profile ?? null };
  }
);
