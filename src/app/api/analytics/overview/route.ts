import { NextRequest, NextResponse } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { analyticsQuerySchema } from "@/features/analytics/schemas/analytics.schema";
import { getAnalyticsBundle } from "@/features/analytics/services/analytics.service";

export async function GET(req: NextRequest) {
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

  const sp = req.nextUrl.searchParams;
  const parsed = analyticsQuerySchema.safeParse({
    tab: sp.get("tab") ?? undefined,
    preset: sp.get("preset") ?? undefined,
    startDate: sp.get("startDate") || null,
    endDate: sp.get("endDate") || null,
    currency: sp.get("currency") ?? undefined,
    categoryId: sp.get("categoryId") || null,
    merchant: sp.get("merchant") || null,
    paymentMethod: sp.get("paymentMethod") || null,
    transactionType: sp.get("transactionType") ?? undefined,
    comparison: sp.get("comparison") ?? undefined,
    interval: sp.get("interval") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid analytics filters." },
      { status: 400 }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("preferred_currency")
    .eq("id", user.id)
    .maybeSingle();

  const currency =
    parsed.data.currency ?? profile?.preferred_currency ?? "INR";

  const bundle = await getAnalyticsBundle(supabase, user.id, {
    tab: parsed.data.tab,
    preset: parsed.data.preset,
    startDate: parsed.data.startDate ?? null,
    endDate: parsed.data.endDate ?? null,
    currency,
    categoryId: parsed.data.categoryId ?? null,
    merchant: parsed.data.merchant ?? null,
    paymentMethod: parsed.data.paymentMethod ?? null,
    transactionType: parsed.data.transactionType,
    comparison: parsed.data.comparison,
    interval: parsed.data.interval ?? "day",
  });

  return NextResponse.json(bundle, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
