import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { exportFormatSchema } from "@/features/reports/schemas/report.schema";
import { downloadReportExportBuffer } from "@/features/reports/services/report-export.service";
import {
  buildReportDownloadFilename,
  type ReportExportExtension,
} from "@/features/reports/utils/filename-sanitization";

export const runtime = "nodejs";

export async function GET(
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

  const result = await downloadReportExportBuffer(
    supabase,
    user.id,
    user.email ?? null,
    id,
    parsedFormat.data
  );

  if (!result.ok || !result.buffer || !result.contentType) {
    return NextResponse.json(
      { error: result.error ?? "Failed to download report export." },
      { status: result.statusCode }
    );
  }

  const ext: ReportExportExtension =
    parsedFormat.data === "excel" ? "xlsx" : parsedFormat.data;
  const filename = buildReportDownloadFilename(
    result.reportNumber ?? "LIQ-REPORT",
    ext
  );

  return new NextResponse(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(result.buffer.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
