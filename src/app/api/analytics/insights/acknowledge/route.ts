import { NextRequest, NextResponse } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import { acknowledgeInsightSchema } from "@/features/analytics/schemas/analytics.schema";

export async function POST(req: NextRequest) {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = acknowledgeInsightSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from("analytics_insights")
    .upsert(
      {
        user_id: user.id,
        insight_type: input.insightType,
        entity_id: input.entityId ?? null,
        insight_fingerprint: input.insightFingerprint,
        metadata: (input.metadata ?? {}) as Json,
        status: input.status,
        acknowledged_at: input.status === "active" ? null : nowIso,
      },
      { onConflict: "user_id,insight_fingerprint" }
    )
    .select("id, insight_fingerprint, status, acknowledged_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Failed to save insight status." },
      { status: 500 }
    );
  }

  return NextResponse.json({ insight: data });
}
