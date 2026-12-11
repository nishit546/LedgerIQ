import type { Metadata } from "next";
import Link from "next/link";
import { FileSpreadsheet, Receipt, Wallet } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { ErrorState } from "@/components/shared/error-state";
import { parseDashboardSearchParams } from "@/features/dashboard/schemas/dashboard-filter.schema";
import { resolveDateRange } from "@/features/dashboard/utils/date-range";
import {
  getAvailableCurrencies,
  getCategoryBreakdown,
  getDashboardSummary,
  getExpenseTrend,
  getReceiptStatusSummary,
  getRecentActivity,
  getRecentExpenses,
  getRecentReceipts,
  getRecentReports,
} from "@/features/dashboard/services/dashboard.service";
import { DashboardFilters } from "@/features/dashboard/components/dashboard-filters";
import { OnboardingCard } from "@/features/dashboard/components/onboarding-card";
import { OverviewCards } from "@/features/dashboard/components/overview-cards";
import { ExpenseTrend } from "@/features/dashboard/components/expense-trend";
import { CategoryBreakdown } from "@/features/dashboard/components/category-breakdown";
import { ReceiptStatusSummary } from "@/features/dashboard/components/receipt-status-summary";
import { RecentReceipts } from "@/features/dashboard/components/recent-receipts";
import { RecentExpenses } from "@/features/dashboard/components/recent-expenses";
import { RecentReports } from "@/features/dashboard/components/recent-reports";
import { ActivityTimeline } from "@/features/dashboard/components/activity-timeline";

export const metadata: Metadata = {
  title: "Overview",
  description: "LedgerIQ expense overview, receipt statuses, and verified reports.",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    from?: string;
    to?: string;
    currency?: string;
  }>;
}) {
  const user = await requireAuthenticatedUser(APP_CONFIG.routes.dashboard);
  const [profileData, rawParams, supabase] = await Promise.all([
    getCurrentUserProfile(),
    searchParams,
    tryCreateSupabaseServerClient(),
  ]);

  const profile = profileData?.profile;
  const preferredCurrency = profile?.preferred_currency ?? "INR";
  const timezone = profile?.timezone ?? "Asia/Kolkata";
  const displayName =
    profile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : user.email ?? "there");

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to load your workspace data."
      />
    );
  }

  const parsedFilters = parseDashboardSearchParams(rawParams, preferredCurrency);
  const resolvedRange = resolveDateRange(
    parsedFilters.range,
    timezone,
    parsedFilters.from,
    parsedFilters.to
  );

  const [
    availableCurrencies,
    summary,
    trend,
    breakdown,
    receiptStatuses,
    recentReceipts,
    recentExpenses,
    recentReports,
    recentActivity,
  ] = await Promise.all([
    getAvailableCurrencies(supabase, preferredCurrency),
    getDashboardSummary(supabase, parsedFilters.currency, resolvedRange),
    getExpenseTrend(supabase, parsedFilters.currency, resolvedRange),
    getCategoryBreakdown(supabase, parsedFilters.currency, resolvedRange),
    getReceiptStatusSummary(supabase),
    getRecentReceipts(supabase, 5),
    getRecentExpenses(supabase, 5),
    getRecentReports(supabase, 5),
    getRecentActivity(supabase, 8),
  ]);

  const showOnboarding =
    summary.data !== null &&
    summary.data.totalReceipts === 0 &&
    summary.data.finalizedReports === 0;

  return (
    <div className="space-y-6">
      {/* Section A: Welcome & Primary Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Welcome back, {displayName}.
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s what&apos;s happening with your expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={APP_CONFIG.routes.receipts}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground shadow-2xs transition-colors hover:bg-brand-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Receipt className="size-3.5" aria-hidden="true" />
            Upload receipts
          </Link>
          <Link
            href={`${APP_CONFIG.routes.expenses}?status=needs_review`}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Wallet className="size-3.5 text-muted-foreground" aria-hidden="true" />
            Review expenses
          </Link>
          <Link
            href={APP_CONFIG.routes.reports}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileSpreadsheet
              className="size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            Create report
          </Link>
        </div>
      </div>

      {/* Filters */}
      <DashboardFilters
        range={resolvedRange.preset}
        from={parsedFilters.from}
        to={parsedFilters.to}
        currency={parsedFilters.currency}
        availableCurrencies={availableCurrencies}
        activeRangeLabel={resolvedRange.label}
      />

      {/* New User Onboarding Card when workspace has no receipts/reports */}
      {showOnboarding ? (
        <OnboardingCard
          totalReceipts={summary.data?.totalReceipts ?? 0}
          verifiedCount={summary.data?.verifiedCount ?? 0}
          finalizedReports={summary.data?.finalizedReports ?? 0}
        />
      ) : null}

      {/* Section B: 4 Financial Summary Cards */}
      <OverviewCards
        summary={summary}
        currency={parsedFilters.currency}
        rangeLabel={resolvedRange.label}
      />

      {/* Trend & Category Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ExpenseTrend
            trend={trend}
            currency={parsedFilters.currency}
            rangeLabel={resolvedRange.label}
          />
        </div>
        <div className="lg:col-span-4">
          <CategoryBreakdown
            breakdown={breakdown}
            currency={parsedFilters.currency}
          />
        </div>
      </div>

      {/* Receipt Processing Status Overview */}
      <ReceiptStatusSummary counts={receiptStatuses} />

      {/* Recent Receipts & Recent Expenses */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RecentReceipts receipts={recentReceipts} />
        <RecentExpenses expenses={recentExpenses} />
      </div>

      {/* Recent Reports & Activity Timeline */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RecentReports reports={recentReports} />
        <ActivityTimeline activity={recentActivity} />
      </div>
    </div>
  );
}
