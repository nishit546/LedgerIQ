"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { formatDisplayMoney } from "@/features/reports/utils/report-formatting";
import type { AnalyticsBundle } from "../types/analytics.types";
import { AnalyticsFilters } from "./analytics-filters";
import {
  AnomalyDetectionPanel,
  FinancialInsightsPanel,
} from "./anomaly-and-insights";

const SpendingTrendChart = dynamic(
  () =>
    import("./analytics-charts").then((mod) => mod.SpendingTrendChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 animate-pulse rounded-xl border border-border bg-card p-5" />
    ),
  }
);

const CategoryBarChart = dynamic(
  () => import("./analytics-charts").then((mod) => mod.CategoryBarChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 animate-pulse rounded-xl border border-border bg-card p-5" />
    ),
  }
);

export function AnalyticsWorkspace({ bundle }: { bundle: AnalyticsBundle }) {
  const {
    filters,
    availableCurrencies,
    availableCategories,
    availablePaymentMethods,
    overview,
    comparison,
    trend,
    categories,
    hasAnyNegativeOrRefund,
    merchants,
    paymentMethods,
    taxes,
    processing,
    verification,
    anomalies,
    insights,
  } = bundle;

  const [merchantSearch, setMerchantSearch] = useState("");
  const filteredMerchants = useMemo(() => {
    const q = merchantSearch.trim().toLowerCase();
    if (!q) return merchants.slice(0, 20);
    return merchants.filter((m) => m.displayName.toLowerCase().includes(q));
  }, [merchants, merchantSearch]);

  const tab = filters.tab;
  const noVerifiedExpenses =
    overview.transactionCount === 0 && tab !== "processing";

  return (
    <div className="space-y-6">
      <AnalyticsFilters
        filters={filters}
        availableCurrencies={availableCurrencies}
        availableCategories={availableCategories}
        availablePaymentMethods={availablePaymentMethods}
      />

      {noVerifiedExpenses ? (
        <EmptyState
          icon={BarChart3}
          title="No verified expense data for these filters"
          description="Authoritative financial analytics include verified expenses only. Verify extracted receipts or adjust your date/currency filters."
          action={
            <Link
              href="/expenses?status=needs_review"
              className={buttonVariants({ size: "sm" })}
            >
              Review pending expenses
            </Link>
          }
        />
      ) : (
        <>
          {/* OVERVIEW TAB */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Compact Overview Metrics */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    Net verified spending
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
                    {formatDisplayMoney(overview.netSpending, overview.currency)}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {overview.transactionCount} verified · Gross{" "}
                    {formatDisplayMoney(overview.totalSpending, overview.currency)}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    Average transaction
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {overview.averageTransaction !== null
                      ? formatDisplayMoney(
                          overview.averageTransaction,
                          overview.currency
                        )
                      : "—"}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    Monthly avg:{" "}
                    {overview.monthlyAverage !== null
                      ? formatDisplayMoney(
                          overview.monthlyAverage,
                          overview.currency
                        )
                      : "—"}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    Largest category
                  </div>
                  <div className="mt-1 truncate text-base font-semibold">
                    {overview.largestCategory?.categoryName ?? "—"}
                  </div>
                  <div className="mt-1 font-mono text-xs text-muted-foreground">
                    {overview.largestCategory
                      ? formatDisplayMoney(
                          overview.largestCategory.amount,
                          overview.currency
                        )
                      : "No positive category spend"}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    Known recorded tax
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {formatDisplayMoney(
                      overview.knownRecordedTax,
                      overview.currency
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {overview.expensesWithTax} with tax ·{" "}
                    {overview.expensesMissingTax} missing tax
                  </div>
                </div>
              </div>

              {/* Period Comparison Banner */}
              {comparison && (
                <div className="rounded-xl border border-border bg-card p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-foreground">
                        Period Comparison:
                      </span>{" "}
                      <span className="text-muted-foreground">
                        {comparison.comparisonLabel}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 font-mono">
                      <span>
                        Previous:{" "}
                        {formatDisplayMoney(
                          comparison.previousNetSpending,
                          overview.currency
                        )}{" "}
                        ({comparison.previousCount})
                      </span>
                      <span className="font-semibold">
                        Delta:{" "}
                        {comparison.absoluteDifference >= 0 ? "+" : ""}
                        {formatDisplayMoney(
                          comparison.absoluteDifference,
                          overview.currency
                        )}
                        {comparison.percentChange !== null &&
                          ` (${comparison.percentChange > 0 ? "+" : ""}${comparison.percentChange.toFixed(1)}%)`}
                      </span>
                    </div>
                  </div>
                  {comparison.zeroBaselineNote && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {comparison.zeroBaselineNote}
                    </p>
                  )}
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                <SpendingTrendChart data={trend} currency={overview.currency} />
                <CategoryBarChart
                  categories={categories}
                  currency={overview.currency}
                />
              </div>

              <FinancialInsightsPanel insights={insights} filters={filters} />
              <AnomalyDetectionPanel anomalies={anomalies} />
            </div>
          )}

          {/* SPENDING TAB */}
          {tab === "spending" && (
            <div className="space-y-6">
              <SpendingTrendChart data={trend} currency={overview.currency} />

              {/* Category Table with Drill-Down */}
              <div className="rounded-xl border border-border bg-card p-5">
                <h3 className="mb-3 text-sm font-semibold">
                  Category Breakdown
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="border-b border-border text-[11px] text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Category</th>
                        <th className="py-2 px-3 text-right font-medium">
                          Count
                        </th>
                        <th className="py-2 px-3 text-right font-medium">
                          Gross
                        </th>
                        <th className="py-2 px-3 text-right font-medium">
                          Refunds
                        </th>
                        <th className="py-2 px-3 text-right font-medium">
                          Net
                        </th>
                        {!hasAnyNegativeOrRefund && (
                          <th className="py-2 pl-3 text-right font-medium">
                            Share
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {categories.map((cat) => (
                        <tr key={cat.categoryName} className="hover:bg-muted/20">
                          <td className="py-2.5 pr-3 font-medium">
                            <Link
                              href={
                                cat.categoryId
                                  ? `/expenses?category=${cat.categoryId}&status=verified`
                                  : "/expenses?status=verified"
                              }
                              className="hover:underline"
                            >
                              {cat.categoryName}
                            </Link>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {cat.transactionCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatDisplayMoney(
                              cat.grossSpending,
                              overview.currency
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">
                            {cat.refundAmount > 0
                              ? `-${formatDisplayMoney(cat.refundAmount, overview.currency)}`
                              : "—"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatDisplayMoney(
                              cat.netSpending,
                              overview.currency
                            )}
                          </td>
                          {!hasAnyNegativeOrRefund && (
                            <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-muted-foreground">
                              {cat.sharePercent !== null
                                ? `${cat.sharePercent.toFixed(1)}%`
                                : "—"}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payment Method Table */}
              <div className="rounded-xl border border-border bg-card p-5">
                <h3 className="mb-3 text-sm font-semibold">
                  Payment Method Breakdown
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border text-[11px] text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Payment Method</th>
                        <th className="py-2 px-3 text-right font-medium">
                          Count
                        </th>
                        <th className="py-2 pl-3 text-right font-medium">
                          Net Spending
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paymentMethods.map((pm) => (
                        <tr key={pm.paymentMethod}>
                          <td className="py-2 pr-3 font-medium">
                            {pm.paymentMethod}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {pm.transactionCount}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono font-semibold tabular-nums">
                            {formatDisplayMoney(
                              pm.netSpending,
                              overview.currency
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MERCHANTS TAB */}
          {tab === "merchants" && (
            <div className="space-y-4 rounded-xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">
                    Merchant Spending Analysis ({merchants.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Grouped using normalized merchant names while preserving
                    display names.
                  </p>
                </div>
                <Input
                  value={merchantSearch}
                  onChange={(e) => setMerchantSearch(e.target.value)}
                  placeholder="Search merchant..."
                  className="h-8 w-56 text-xs"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-border text-[11px] text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Merchant</th>
                      <th className="py-2 px-3 text-right font-medium">
                        Count
                      </th>
                      <th className="py-2 px-3 text-right font-medium">
                        Total Spending
                      </th>
                      <th className="py-2 px-3 text-right font-medium">
                        Average
                      </th>
                      <th className="py-2 px-3 font-medium">First Date</th>
                      <th className="py-2 px-3 font-medium">Last Date</th>
                      <th className="py-2 pl-3 font-medium">Categories</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredMerchants.map((m) => (
                      <tr key={m.normalizedKey} className="hover:bg-muted/20">
                        <td className="py-2.5 pr-3 font-medium">
                          <Link
                            href={`/expenses?q=${encodeURIComponent(m.displayName)}&status=verified`}
                            className="hover:underline"
                          >
                            {m.displayName}
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {m.transactionCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatDisplayMoney(
                            m.totalSpending,
                            overview.currency
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatDisplayMoney(
                            m.averageAmount,
                            overview.currency
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-muted-foreground">
                          {m.firstDate}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-muted-foreground">
                          {m.lastDate}
                        </td>
                        <td className="py-2.5 pl-3 text-muted-foreground">
                          {m.categories.join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAXES TAB */}
          {tab === "taxes" && (
            <div className="space-y-6">
              <div className="rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
                Tax analytics summarize recorded expense information and are not
                a tax filing calculation.
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    Known recorded tax
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {formatDisplayMoney(
                      taxes.knownRecordedTax,
                      overview.currency
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    With recorded tax
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {taxes.expensesWithTax}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    Zero / tax-free
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {taxes.expensesWithZeroTax}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">
                    Missing tax info
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">
                    {taxes.expensesMissingTax}
                  </div>
                </div>
              </div>

              {taxes.gstTotals.hasGstData && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border bg-card p-4 text-xs">
                    <div className="text-muted-foreground">Recorded CGST</div>
                    <div className="mt-1 font-mono text-base font-semibold">
                      {formatDisplayMoney(
                        taxes.gstTotals.cgst,
                        overview.currency
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-4 text-xs">
                    <div className="text-muted-foreground">Recorded SGST</div>
                    <div className="mt-1 font-mono text-base font-semibold">
                      {formatDisplayMoney(
                        taxes.gstTotals.sgst,
                        overview.currency
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-4 text-xs">
                    <div className="text-muted-foreground">Recorded IGST</div>
                    <div className="mt-1 font-mono text-base font-semibold">
                      {formatDisplayMoney(
                        taxes.gstTotals.igst,
                        overview.currency
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="mb-3 text-sm font-semibold">Tax by Month</h3>
                  <div className="space-y-2 text-xs">
                    {taxes.byMonth.length === 0 ? (
                      <p className="text-muted-foreground">No recorded tax.</p>
                    ) : (
                      taxes.byMonth.map((m) => (
                        <div
                          key={m.month}
                          className="flex items-center justify-between border-b border-border/60 pb-1.5 last:border-0"
                        >
                          <span className="font-mono">{m.month}</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatDisplayMoney(m.taxAmount, overview.currency)}{" "}
                            ({m.count})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="mb-3 text-sm font-semibold">
                    Tax by Category
                  </h3>
                  <div className="space-y-2 text-xs">
                    {taxes.byCategory.length === 0 ? (
                      <p className="text-muted-foreground">No recorded tax.</p>
                    ) : (
                      taxes.byCategory.map((c) => (
                        <div
                          key={c.categoryName}
                          className="flex items-center justify-between border-b border-border/60 pb-1.5 last:border-0"
                        >
                          <span>{c.categoryName}</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatDisplayMoney(c.taxAmount, overview.currency)}{" "}
                            ({c.count})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* RECEIPT PROCESSING & VERIFICATION TAB (always visible even if no verified expenses yet) */}
      {tab === "processing" && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
            Operational pipeline metrics reflect all uploaded receipts and
            extraction job attempts (distinct from verified financial totals).
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">
                Receipts uploaded
              </div>
              <div className="mt-1 font-mono text-xl font-semibold">
                {processing.totalReceiptsUploaded}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {processing.verifiedReceipts} verified ·{" "}
                {processing.failedReceipts} failed
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">
                Job success rate
              </div>
              <div className="mt-1 font-mono text-xl font-semibold">
                {processing.successRatePercent !== null
                  ? `${processing.successRatePercent}%`
                  : "—"}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {processing.completedAttempts} completed /{" "}
                {processing.completedAttempts + processing.failedAttempts}{" "}
                terminal
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">
                Avg / Median duration
              </div>
              <div className="mt-1 font-mono text-xl font-semibold">
                {processing.averageDurationMs !== null
                  ? `${(processing.averageDurationMs / 1000).toFixed(2)}s`
                  : "—"}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                Median:{" "}
                {processing.medianDurationMs !== null
                  ? `${(processing.medianDurationMs / 1000).toFixed(2)}s`
                  : "—"}{" "}
                · Retries: {processing.retryCount}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">
                Verification pipeline
              </div>
              <div className="mt-1 font-mono text-xl font-semibold">
                {verification.verifiedCount} verified
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {verification.needsReviewCount} review ·{" "}
                {verification.confirmedDuplicatesCount} dupes ·{" "}
                {verification.correctedCount} edited
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="mb-3 text-sm font-semibold">
              AI Extraction Providers
            </h3>
            {processing.providerBreakdown.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No extraction jobs recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-[11px] text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Provider</th>
                      <th className="py-2 px-3 text-right font-medium">
                        Attempts
                      </th>
                      <th className="py-2 px-3 text-right font-medium">
                        Completed
                      </th>
                      <th className="py-2 px-3 text-right font-medium">
                        Failed
                      </th>
                      <th className="py-2 px-3 text-right font-medium">
                        Avg Duration
                      </th>
                      <th className="py-2 pl-3 text-right font-medium">
                        Recorded Tokens
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {processing.providerBreakdown.map((p) => (
                      <tr key={p.provider}>
                        <td className="py-2 pr-3 font-medium">{p.provider}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {p.attempts}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {p.completed}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {p.failed}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {p.averageDurationMs !== null
                            ? `${(p.averageDurationMs / 1000).toFixed(2)}s`
                            : "—"}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums">
                          {p.totalTokens !== null
                            ? p.totalTokens.toLocaleString()
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
