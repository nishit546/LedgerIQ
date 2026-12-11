import "server-only";

import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { APP_CONFIG } from "@/constants/app";
import { getAuthenticatedUser } from "@/lib/auth/get-user";

/**
 * Server-side authorization guard. Redirects unauthenticated requests to
 * `/login` (preserving a safe internal return path when provided).
 */
export async function requireAuthenticatedUser(
  returnTo?: string
): Promise<User> {
  const user = await getAuthenticatedUser();

  if (!user) {
    const loginUrl = returnTo
      ? `${APP_CONFIG.routes.login}?next=${encodeURIComponent(returnTo)}`
      : APP_CONFIG.routes.login;
    redirect(loginUrl);
  }

  return user;
}
