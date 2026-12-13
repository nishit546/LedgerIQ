import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Serverless-safe PostgreSQL-backed sliding-window rate limiter using
 * existing user-scoped tables (`processing_jobs` / `receipts`).
 */
export async function checkUserTableRateLimit(
  supabase: TypedSupabaseClient,
  table: "processing_jobs" | "receipts",
  timestampColumn: "created_at" | "uploaded_at",
  userId: string,
  maxRequests: number,
  windowSeconds = 60
): Promise<RateLimitResult> {
  const windowStart = new Date(Date.now() - windowSeconds * 1000).toISOString();

  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte(timestampColumn, windowStart);

  if (error || count === null) {
    // Fail open on transient count errors so legitimate users are not blocked
    return { allowed: true, remaining: maxRequests, retryAfterSeconds: 0 };
  }

  const remaining = Math.max(0, maxRequests - count);
  return {
    allowed: count < maxRequests,
    remaining,
    retryAfterSeconds: count < maxRequests ? 0 : windowSeconds,
  };
}
