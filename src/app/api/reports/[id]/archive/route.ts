import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }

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

  const { data: updated, error } = await supabase
    .from("reports")
    .update({
      status: "archived",
      archived_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "finalized")
    .select("id, report_number, status")
    .maybeSingle();

  if (error || !updated) {
    return NextResponse.json(
      { error: "Only finalized reports can be archived." },
      { status: 409 }
    );
  }

  await supabase.rpc("log_user_activity", {
    p_entity_type: "report",
    p_entity_id: id,
    p_action: "report_archived",
    p_metadata: { report_number: updated.report_number },
  });

  return NextResponse.json({ report: updated });
}
