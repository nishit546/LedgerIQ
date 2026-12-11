import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialSummaryCard } from "@/components/shared/financial-summary-card";
import { CategoryBreakdown } from "@/features/dashboard/components/category-breakdown";
import { resolveDateRange } from "@/features/dashboard/utils/date-range";
import {
  getCategoryBreakdown,
  getDashboardSummary,
} from "@/features/dashboard/services/dashboard.service";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Verified spend summaries and category analytics.",
};

export default async function AnalyticsPage() {
  await requireAuthenticatedUser(APP_CONFIG.routes.analytics);
  const [profileData, supabase] = await Promise.all([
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

  const currency = profileData?.profile?.preferred_currency ?? "INR";
  const timezone = profileData?.profile?.timezone ?? "Asia/Kolkata";
  const allTimeRange = resolveDateRange("all_time", timezone);

  const [summary, breakdown] = await Promise.all([
    getDashboardSummary(supabase, currency, allTimeRange),
    getCategoryBreakdown(supabase, currency, allTimeRange),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="All-time verified spend summary. Deeper multi-period analytics arrive in a future phase."
        badge={currency}
      />

      {summary.error ? (
        <ErrorState description={summary.error} />
      ) : summary.data && summary.data.verifiedCount === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No verified expense data yet"
          description="Verify receipts and expenses to unlock category and spend breakdowns."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FinancialSummaryCard
              label="All-time verified spend"
              value={summary.data?.verifiedTotal ?? 0}
              currency={currency}
              hint={`${summary.data?.verifiedCount ?? 0} verified expenses`}
            />
            <FinancialSummaryCard
              label="Receipts processed"
              value={String(summary.data?.totalReceipts ?? 0)}
              hint="Total uploaded documents"
            />
            <FinancialSummaryCard
              label="Finalized reports"
              value={String(summary.data?.finalizedReports ?? 0)}
              hint="Audit-ready expense reports"
            />
          </div>

          <CategoryBreakdown breakdown={breakdown} currency={currency} />
        </>
      )}
    </div>
  );
}
