import { NextRequest, NextResponse } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { createGeminiClient } from "@/lib/ai/client";
import { analyticsQuerySchema } from "@/features/analytics/schemas/analytics.schema";
import { getAnalyticsBundle } from "@/features/analytics/services/analytics.service";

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

  const body = await req.json().catch(() => ({}));
  const parsed = analyticsQuerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid analytics parameters." },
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
    tab: "overview",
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

  // Deterministic fallback summary
  const fallbackSummary =
    bundle.overview.transactionCount === 0
      ? "No verified expenses match the selected filters."
      : `Across ${bundle.overview.transactionCount} verified expense(s), net spending is ${bundle.overview.currency} ${bundle.overview.netSpending.toFixed(2)} with ${bundle.overview.currency} ${bundle.overview.knownRecordedTax.toFixed(2)} in known recorded tax.${bundle.overview.largestCategory ? ` The largest category is ${bundle.overview.largestCategory.categoryName} (${bundle.overview.currency} ${bundle.overview.largestCategory.amount.toFixed(2)}).` : ""}`;

  let gemini: ReturnType<typeof createGeminiClient> | null = null;
  try {
    gemini = createGeminiClient();
  } catch {
    gemini = null;
  }

  if (!gemini || bundle.overview.transactionCount === 0) {
    return NextResponse.json({
      source: "deterministic",
      summary: fallbackSummary,
    });
  }

  try {
    const aggregatePayload = {
      currency: bundle.overview.currency,
      periodStart: bundle.filters.startDate,
      periodEnd: bundle.filters.endDate,
      transactionCount: bundle.overview.transactionCount,
      grossSpending: bundle.overview.totalSpending,
      refunds: bundle.overview.refundTotal,
      netSpending: bundle.overview.netSpending,
      knownRecordedTax: bundle.overview.knownRecordedTax,
      expensesMissingTax: bundle.overview.expensesMissingTax,
      topCategories: bundle.categories.slice(0, 5).map((c) => ({
        name: c.categoryName,
        netSpending: c.netSpending,
        sharePercent: c.sharePercent,
      })),
      comparison: bundle.comparison
        ? {
            label: bundle.comparison.comparisonLabel,
            previousNetSpending: bundle.comparison.previousNetSpending,
            absoluteDifference: bundle.comparison.absoluteDifference,
            percentChange: bundle.comparison.percentChange,
          }
        : null,
    };

    const response = await gemini.client.models.generateContent({
      model: gemini.model,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Summarize these precomputed financial metrics in 2-3 neutral sentences. Rules: Use ONLY the supplied numbers, do not invent amounts or dates, do not forecast, do not infer fraud, and do not give investment or tax advice.\n\nMetrics:\n${JSON.stringify(aggregatePayload)}`,
            },
          ],
        },
      ],
    });

    const text = response.text?.trim();
    if (!text) {
      return NextResponse.json({
        source: "deterministic",
        summary: fallbackSummary,
      });
    }

    return NextResponse.json({
      source: "gemini",
      summary: text,
    });
  } catch {
    return NextResponse.json({
      source: "deterministic",
      summary: fallbackSummary,
    });
  }
}
