import { NextRequest, NextResponse } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { analyticsExportSchema } from "@/features/analytics/schemas/analytics.schema";
import { getAnalyticsBundle } from "@/features/analytics/services/analytics.service";
import {
  generateAnalyticsCsv,
  generateAnalyticsExcel,
  generateAnalyticsPdf,
} from "@/features/analytics/services/analytics-export.service";

export const runtime = "nodejs";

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
  const parsed = analyticsExportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid export parameters." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const bundle = await getAnalyticsBundle(supabase, user.id, {
    tab: "overview",
    preset: input.preset,
    startDate: input.startDate ?? null,
    endDate: input.endDate ?? null,
    currency: input.currency,
    categoryId: input.categoryId ?? null,
    merchant: input.merchant ?? null,
    paymentMethod: input.paymentMethod ?? null,
    transactionType: input.transactionType,
    comparison: "none",
    interval: "day",
  });

  const exported =
    input.format === "csv"
      ? generateAnalyticsCsv(bundle)
      : input.format === "excel"
        ? await generateAnalyticsExcel(bundle)
        : await generateAnalyticsPdf(bundle);

  return new NextResponse(new Uint8Array(exported.buffer), {
    status: 200,
    headers: {
      "Content-Type": exported.contentType,
      "Content-Disposition": `attachment; filename="${exported.filename}"`,
      "Content-Length": String(exported.buffer.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
