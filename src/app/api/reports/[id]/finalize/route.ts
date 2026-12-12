import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { finalizeReportSchema } from "@/features/reports/schemas/report.schema";
import { finalizeReportForUser } from "@/features/reports/services/report-finalization.service";

export async function POST(
  req: NextRequest,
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

  const body = await req.json().catch(() => ({}));
  const parsed = finalizeReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid finalization options." },
      { status: 400 }
    );
  }

  const outcome = await finalizeReportForUser(
    supabase,
    user.id,
    user.email ?? null,
    id,
    parsed.data
  );

  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error, details: outcome.details },
      { status: outcome.statusCode }
    );
  }

  return NextResponse.json({ canonical: outcome.canonical });
}
