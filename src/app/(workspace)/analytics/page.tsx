import type { Metadata } from "next";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { analyticsQuerySchema } from "@/features/analytics/schemas/analytics.schema";
import { getAnalyticsBundle } from "@/features/analytics/services/analytics.service";
import { AnalyticsWorkspace } from "@/features/analytics/components/analytics-workspace";

export const metadata: Metadata = {
  title: "Financial Analytics",
  description:
    "Understand your spending patterns and make sense of your financial records.",
};

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    preset?: string;
    startDate?: string;
    endDate?: string;
    currency?: string;
    categoryId?: string;
    merchant?: string;
    paymentMethod?: string;
    transactionType?: string;
    comparison?: string;
    interval?: string;
  }>;
}) {
  const user = await requireAuthenticatedUser(APP_CONFIG.routes.analytics);
  const [params, profileData, supabase] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
    tryCreateSupabaseServerClient(),
  ]);

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to view analytics."
      />
    );
  }

  const parsed = analyticsQuerySchema.safeParse({
    tab: params.tab,
    preset: params.preset,
    startDate: params.startDate || null,
    endDate: params.endDate || null,
    currency: params.currency,
    categoryId: params.categoryId || null,
    merchant: params.merchant || null,
    paymentMethod: params.paymentMethod || null,
    transactionType: params.transactionType,
    comparison: params.comparison,
    interval: params.interval,
  });

  const preferredCurrency = profileData?.profile?.preferred_currency ?? "INR";
  const filterInput = parsed.success
    ? {
        tab: parsed.data.tab,
        preset: parsed.data.preset,
        startDate: parsed.data.startDate ?? null,
        endDate: parsed.data.endDate ?? null,
        currency: parsed.data.currency ?? preferredCurrency,
        categoryId: parsed.data.categoryId ?? null,
        merchant: parsed.data.merchant ?? null,
        paymentMethod: parsed.data.paymentMethod ?? null,
        transactionType: parsed.data.transactionType,
        comparison: parsed.data.comparison,
        interval: parsed.data.interval ?? ("day" as const),
      }
    : {
        tab: "overview" as const,
        preset: "this_month" as const,
        startDate: null,
        endDate: null,
        currency: preferredCurrency,
        categoryId: null,
        merchant: null,
        paymentMethod: null,
        transactionType: "all" as const,
        comparison: "previous_period" as const,
        interval: "day" as const,
      };

  const bundle = await getAnalyticsBundle(supabase, user.id, filterInput);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial analytics"
        description="Understand your spending patterns and make sense of your financial records."
        badge={bundle.overview.currency}
      />
      <AnalyticsWorkspace bundle={bundle} />
    </div>
  );
}
