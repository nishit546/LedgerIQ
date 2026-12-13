"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  AnalyticsFilterState,
  AnalyticsTab,
} from "../types/analytics.types";

const TABS: Array<{ id: AnalyticsTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "spending", label: "Spending" },
  { id: "merchants", label: "Merchants" },
  { id: "taxes", label: "Taxes" },
  { id: "processing", label: "Receipt Processing" },
];

export function AnalyticsFilters({
  filters,
  availableCurrencies,
  availableCategories,
  availablePaymentMethods,
}: {
  filters: AnalyticsFilterState;
  availableCurrencies: string[];
  availableCategories: Array<{ id: string; name: string }>;
  availablePaymentMethods: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [exporting, setExporting] = useState<"csv" | "excel" | "pdf" | null>(
    null
  );

  function updateParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "" || v === "all") {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function resetFilters() {
    router.push(`${pathname}?tab=${filters.tab}`);
  }

  async function handleExport(format: "csv" | "excel" | "pdf") {
    if (exporting) return;
    setExporting(format);
    try {
      const res = await fetch("/api/analytics/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          preset: filters.preset,
          startDate: filters.startDate,
          endDate: filters.endDate,
          currency: filters.currency,
          categoryId: filters.categoryId,
          merchant: filters.merchant,
          paymentMethod: filters.paymentMethod,
          transactionType: filters.transactionType,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Failed to export ${format.toUpperCase()}.`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext = format === "excel" ? "xlsx" : format;
      a.download = `LedgerIQ_Analytics_${filters.currency}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Analytics ${format.toUpperCase()} downloaded.`);
    } catch {
      toast.error("Network error exporting analytics.");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-3">
      {/* Tab Bar + Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {TABS.map((t) => {
            const active = filters.tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateParams({ tab: t.id })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["csv", "excel", "pdf"] as const).map((fmt) => (
            <Button
              key={fmt}
              variant="outline"
              size="xs"
              onClick={() => handleExport(fmt)}
              disabled={Boolean(exporting)}
            >
              {exporting === fmt ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : (
                <Download className="mr-1 h-3 w-3" />
              )}
              {fmt.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>

      {/* Filter Controls */}
      <div className="grid gap-2.5 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-6">
        <select
          aria-label="Date range"
          value={filters.preset}
          onChange={(e) =>
            updateParams({
              preset: e.target.value,
              startDate: null,
              endDate: null,
            })
          }
          className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs"
        >
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
          <option value="this_month">This month</option>
          <option value="last_month">Last month</option>
          <option value="this_quarter">This quarter</option>
          <option value="this_year">This year</option>
          <option value="last_year">Last year</option>
          <option value="all_time">All time</option>
          <option value="custom">Custom range</option>
        </select>

        <select
          aria-label="Currency"
          value={filters.currency}
          onChange={(e) => updateParams({ currency: e.target.value })}
          className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs"
        >
          {availableCurrencies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Category"
          value={filters.categoryId ?? "all"}
          onChange={(e) => updateParams({ categoryId: e.target.value })}
          className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs"
        >
          <option value="all">All categories</option>
          {availableCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Payment method"
          value={filters.paymentMethod ?? "all"}
          onChange={(e) => updateParams({ paymentMethod: e.target.value })}
          className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs"
        >
          <option value="all">All payment methods</option>
          {availablePaymentMethods.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>

        <select
          aria-label="Comparison period"
          value={filters.comparison}
          onChange={(e) => updateParams({ comparison: e.target.value })}
          className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs"
        >
          <option value="previous_period">vs Previous period</option>
          <option value="previous_month">vs Previous month</option>
          <option value="previous_year">vs Previous year</option>
          <option value="none">No comparison</option>
        </select>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Transaction type"
            value={filters.transactionType}
            onChange={(e) => updateParams({ transactionType: e.target.value })}
            className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs"
          >
            <option value="all">All types</option>
            <option value="expense">Expenses only</option>
            <option value="refund">Refunds only</option>
          </select>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={resetFilters}
            title="Reset filters"
            aria-label="Reset filters"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>

        {filters.preset === "custom" && (
          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-6">
            <Input
              type="date"
              aria-label="Start date"
              value={filters.startDate ?? ""}
              onChange={(e) => updateParams({ startDate: e.target.value })}
              className="h-8 w-44 text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              aria-label="End date"
              value={filters.endDate ?? ""}
              onChange={(e) => updateParams({ endDate: e.target.value })}
              className="h-8 w-44 text-xs"
            />
          </div>
        )}
      </div>
    </div>
  );
}
