import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { exportFormatSchema } from "@/features/reports/schemas/report.schema";
import { generateAndStoreReportExport } from "@/features/reports/services/report-export.service";

export const runtime = "nodejs";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string; format: string }> }
) {
  const { id, format } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }

  const parsedFormat = exportFormatSchema.safeParse(format);
  if (!parsedFormat.success) {
    return NextResponse.json(
      { error: "Unsupported export format. Use pdf, excel, or csv." },
      { status: 400 }
    );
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

  const result = await generateAndStoreReportExport(
    supabase,
    user.id,
    user.email ?? null,
    id,
    parsedFormat.data
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.statusCode }
    );
  }

  return NextResponse.json({
    format: parsedFormat.data,
    storagePath: result.storagePath,
    byteLength: result.byteLength,
    durationMs: result.durationMs,
  });
}
