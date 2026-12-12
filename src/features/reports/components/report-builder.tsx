"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_REPORT_CONFIG,
  type ReportConfig,
  type ReportExpenseSnapshot,
  type ReportGrouping,
} from "../types/report.types";
import { buildCanonicalReportData } from "../services/report-calculation.service";
import {
  formatDisplayMoney,
  resolveReportPeriodPreset,
  type ReportPeriodPreset,
} from "../utils/report-formatting";
import { ReportPreview } from "./report-preview";

export interface BuilderVerifiedExpense {
  id: string;
  receiptId: string | null;
  receiptFilename: string | null;
  receiptPageCount: number | null;
  merchantName: string;
  transactionDate: string;
  receiptNumber: string | null;
  categoryId: string | null;
  categoryName: string;
  paymentMethod: string | null;
  description: string | null;
  notes: string | null;
  currency: string;
  subtotal: number | null;
  taxAmount: number | null;
  discountAmount: number | null;
  totalAmount: number;
  verifiedAt: string | null;
  previouslyReportedIn: string[];
}

export interface ReportBuilderInitialDraft {
  reportId: string;
  reportNumber: string;
  reportName: string;
  description: string;
  businessName: string;
  preparedFor: string;
  periodStart: string;
  periodEnd: string;
  currency: string;
  config: ReportConfig;
  selectedExpenseIds: string[];
}

const STEPS = [
  { id: 1, title: "Details" },
  { id: 2, title: "Select Expenses" },
  { id: 3, title: "Configure" },
  { id: 4, title: "Review" },
  { id: 5, title: "Finalize" },
] as const;

export function ReportBuilder({
  verifiedExpenses,
  availableCurrencies,
  defaultCurrency,
  ownerInfo,
  preselectedIds = [],
  initialDraft,
}: {
  verifiedExpenses: BuilderVerifiedExpense[];
  availableCurrencies: string[];
  defaultCurrency: string;
  ownerInfo: { name: string; email: string | null };
  preselectedIds?: string[];
  initialDraft?: ReportBuilderInitialDraft;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState<"draft" | "finalize" | null>(null);

  // Step 1: Details
  const initialRange = resolveReportPeriodPreset("this_month");
  const [reportName, setReportName] = useState(
    initialDraft?.reportName ?? `Expense Report (${initialRange.start.slice(0, 7)})`
  );
  const [description, setDescription] = useState(
    initialDraft?.description ?? ""
  );
  const [businessName, setBusinessName] = useState(
    initialDraft?.businessName ?? ""
  );
  const [preparedFor, setPreparedFor] = useState(
    initialDraft?.preparedFor ?? ""
  );
  const [periodPreset, setPeriodPreset] = useState<string>(
    initialDraft ? "custom" : preselectedIds.length > 0 ? "manual" : "this_month"
  );
  const [periodStart, setPeriodStart] = useState(
    initialDraft?.periodStart ??
      (preselectedIds.length > 0 ? "" : initialRange.start)
  );
  const [periodEnd, setPeriodEnd] = useState(
    initialDraft?.periodEnd ??
      (preselectedIds.length > 0 ? "" : initialRange.end)
  );
  const [currency, setCurrency] = useState(
    initialDraft?.currency ?? defaultCurrency ?? "INR"
  );

  // Step 2: Expense selection
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialDraft) return initialDraft.selectedExpenseIds;
    if (preselectedIds.length > 0) return preselectedIds;
    return verifiedExpenses
      .filter(
        (e) =>
          e.currency === (defaultCurrency || "INR") &&
          (!initialRange.start || e.transactionDate >= initialRange.start) &&
          (!initialRange.end || e.transactionDate <= initialRange.end)
      )
      .map((e) => e.id);
  });

  // Step 3: Configuration
  const [config, setConfig] = useState<ReportConfig>(
    initialDraft?.config ?? DEFAULT_REPORT_CONFIG
  );

  const [ackPrior, setAckPrior] = useState(false);

  const currencyExpenses = useMemo(
    () => verifiedExpenses.filter((e) => e.currency === currency),
    [verifiedExpenses, currency]
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedExpenses = useMemo(
    () => currencyExpenses.filter((e) => selectedSet.has(e.id)),
    [currencyExpenses, selectedSet]
  );

  const outOfPeriodCount = useMemo(() => {
    if (!periodStart && !periodEnd) return 0;
    return selectedExpenses.filter(
      (e) =>
        (periodStart && e.transactionDate < periodStart) ||
        (periodEnd && e.transactionDate > periodEnd)
    ).length;
  }, [selectedExpenses, periodStart, periodEnd]);

  const previouslyReportedCount = useMemo(
    () =>
      selectedExpenses.filter((e) => e.previouslyReportedIn.length > 0).length,
    [selectedExpenses]
  );

  const previewCanonical = useMemo(() => {
    const snapshots: ReportExpenseSnapshot[] = selectedExpenses.map((e) => ({
      expenseId: e.id,
      receiptId: e.receiptId,
      receiptFilename: e.receiptFilename,
      receiptPageCount: e.receiptPageCount,
      merchantName: e.merchantName,
      transactionDate: e.transactionDate,
      receiptNumber: e.receiptNumber,
      categoryId: e.categoryId,
      categoryName: e.categoryName,
      paymentMethod: e.paymentMethod,
      description: e.description,
      notes: e.notes,
      currency: e.currency,
      subtotal: e.subtotal,
      taxAmount: e.taxAmount,
      discountAmount: e.discountAmount,
      totalAmount: e.totalAmount,
      isRefund: e.totalAmount < 0,
      taxStatus:
        e.taxAmount === null ? "missing" : e.taxAmount === 0 ? "zero" : "known",
      gstComponents: null,
      verificationStatus: "verified",
      verifiedAt: e.verifiedAt,
      lineItems: [],
    }));

    return buildCanonicalReportData({
      reportId: initialDraft?.reportId ?? "preview",
      reportNumber: initialDraft?.reportNumber ?? "LIQ-PREVIEW",
      reportName: reportName.trim() || "Untitled Expense Report",
      description: description.trim() || null,
      businessName: businessName.trim() || null,
      preparedFor: preparedFor.trim() || null,
      preparedBy: ownerInfo,
      status: "draft",
      currency,
      periodStart: periodStart || null,
      periodEnd: periodEnd || null,
      createdAt: new Date().toISOString(),
      finalizedAt: null,
      config,
      expenses: snapshots,
    });
  }, [
    selectedExpenses,
    initialDraft,
    reportName,
    description,
    businessName,
    preparedFor,
    ownerInfo,
    currency,
    periodStart,
    periodEnd,
    config,
  ]);

  function handlePresetChange(preset: string) {
    setPeriodPreset(preset);
    if (preset === "manual") {
      setPeriodStart("");
      setPeriodEnd("");
      return;
    }
    if (preset === "custom") return;
    const range = resolveReportPeriodPreset(preset as ReportPeriodPreset);
    setPeriodStart(range.start);
    setPeriodEnd(range.end);
  }

  function autoSelectMatchingPeriod() {
    const matching = currencyExpenses
      .filter(
        (e) =>
          (!periodStart || e.transactionDate >= periodStart) &&
          (!periodEnd || e.transactionDate <= periodEnd)
      )
      .map((e) => e.id);
    setSelectedIds(matching);
    toast.info(`Selected ${matching.length} verified expense(s) in period.`);
  }

  function toggleExpense(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function saveOrFinalize(finalizeNow: boolean) {
    if (busy) return;
    if (!reportName.trim()) {
      toast.error("Report name is required.");
      setStep(1);
      return;
    }
    if (selectedExpenses.length === 0) {
      toast.error("Select at least one verified expense.");
      setStep(2);
      return;
    }
    if (periodStart && periodEnd && periodEnd < periodStart) {
      toast.error("End date must be on or after start date.");
      setStep(1);
      return;
    }

    setBusy(finalizeNow ? "finalize" : "draft");
    try {
      const payload = {
        report_name: reportName.trim(),
        description: description.trim() || null,
        business_name: businessName.trim() || null,
        prepared_for: preparedFor.trim() || null,
        period_start: periodStart || null,
        period_end: periodEnd || null,
        currency,
        expense_ids: selectedExpenses.map((e) => e.id),
        config,
      };

      const targetUrl = initialDraft
        ? `/api/reports/${initialDraft.reportId}`
        : "/api/reports";
      const method = initialDraft ? "PATCH" : "POST";

      const saveRes = await fetch(targetUrl, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const saveBody = await saveRes.json().catch(() => ({}));
      if (!saveRes.ok) {
        toast.error(saveBody.error || "Failed to save report.");
        return;
      }

      const reportId =
        initialDraft?.reportId ?? saveBody.report?.id;
      if (!reportId) {
        toast.error("Report saved but missing report ID.");
        return;
      }

      if (!finalizeNow) {
        toast.success("Draft report saved.");
        router.push(`/reports/${reportId}`);
        router.refresh();
        return;
      }

      const finRes = await fetch(`/api/reports/${reportId}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acknowledgePreviouslyReported: ackPrior || previouslyReportedCount === 0,
          allowOutOfPeriod: true,
        }),
      });
      const finBody = await finRes.json().catch(() => ({}));
      if (!finRes.ok) {
        toast.error(
          finBody.error || "Draft saved, but finalization requires attention."
        );
        router.push(`/reports/${reportId}`);
        return;
      }

      toast.success("Report finalized and ready for export!");
      router.push(`/reports/${reportId}`);
      router.refresh();
    } catch {
      toast.error("Network error while saving report.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <nav aria-label="Report builder steps" className="grid grid-cols-5 gap-2">
        {STEPS.map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : completed
                    ? "border-emerald-200 bg-emerald-50/60 text-emerald-800"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px]">
                {s.id}
              </span>
              <span className="truncate">{s.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Step 1 — Report Details */}
      {step === 1 && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">Step 1: Report Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="reportName">Report Name *</Label>
              <Input
                id="reportName"
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                placeholder="e.g., October 2026 Client Travel Expenses"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="businessName">Business / Project Name</Label>
              <Input
                id="businessName"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Optional"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="preparedFor">Prepared For</Label>
              <Input
                id="preparedFor"
                value={preparedFor}
                onChange={(e) => setPreparedFor(e.target.value)}
                placeholder="Optional recipient or department"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="periodPreset">Reporting Period</Label>
              <select
                id="periodPreset"
                value={periodPreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="this_month">This month</option>
                <option value="last_month">Last month</option>
                <option value="this_quarter">This quarter</option>
                <option value="this_year">This year</option>
                <option value="custom">Custom date range</option>
                <option value="manual">Manual selection (no fixed dates)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reportCurrency">Report Currency *</Label>
              <select
                id="reportCurrency"
                value={currency}
                onChange={(e) => {
                  const next = e.target.value;
                  setCurrency(next);
                  setSelectedIds([]);
                }}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
              >
                {availableCurrencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {periodPreset !== "manual" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="periodStart">Start Date</Label>
                  <Input
                    id="periodStart"
                    type="date"
                    value={periodStart}
                    onChange={(e) => {
                      setPeriodPreset("custom");
                      setPeriodStart(e.target.value);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="periodEnd">End Date</Label>
                  <Input
                    id="periodEnd"
                    type="date"
                    value={periodEnd}
                    onChange={(e) => {
                      setPeriodPreset("custom");
                      setPeriodEnd(e.target.value);
                    }}
                  />
                </div>
              </>
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="reportDesc">Description</Label>
              <textarea
                id="reportDesc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional summary or purpose of this expense report..."
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 2 — Select Verified Expenses */}
      {step === 2 && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">
                Step 2: Select Verified Expenses ({selectedExpenses.length}{" "}
                selected)
              </h2>
              <p className="text-xs text-muted-foreground">
                Showing verified {currency} expenses. Unverified, rejected, or
                duplicate-flagged expenses are excluded.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={autoSelectMatchingPeriod}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                Auto-Select Period
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds([])}
              >
                Clear
              </Button>
            </div>
          </div>

          {outOfPeriodCount > 0 && (
            <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {outOfPeriodCount} selected expense(s) fall outside the configured
              reporting period ({periodStart || "—"} to {periodEnd || "—"}).
            </div>
          )}

          {currencyExpenses.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No verified expenses found in {currency}. Verify expenses first or
              switch currency.
            </div>
          ) : (
            <div className="max-h-96 overflow-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-muted/80 text-[11px] text-muted-foreground backdrop-blur">
                  <tr className="border-b border-border">
                    <th className="w-10 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={
                          currencyExpenses.length > 0 &&
                          selectedExpenses.length === currencyExpenses.length
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked
                              ? currencyExpenses.map((x) => x.id)
                              : []
                          )
                        }
                        aria-label="Select all verified expenses"
                      />
                    </th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Merchant</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {currencyExpenses.map((exp) => (
                    <tr
                      key={exp.id}
                      className="cursor-pointer hover:bg-muted/30"
                      onClick={() => toggleExpense(exp.id)}
                    >
                      <td
                        className="px-3 py-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={selectedSet.has(exp.id)}
                          onChange={() => toggleExpense(exp.id)}
                          aria-label={`Select ${exp.merchantName}`}
                        />
                      </td>
                      <td className="px-3 py-2 font-mono">
                        {exp.transactionDate}
                      </td>
                      <td className="px-3 py-2 font-medium">
                        {exp.merchantName}
                        {exp.previouslyReportedIn.length > 0 && (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                            In {exp.previouslyReportedIn.join(", ")}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {exp.categoryName}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {formatDisplayMoney(exp.totalAmount, exp.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Step 3 — Configure Report */}
      {step === 3 && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">
            Step 3: Configure Report Sections &amp; Grouping
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="groupBy">Group / Sort Expenses By</Label>
              <select
                id="groupBy"
                value={config.groupBy}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    groupBy: e.target.value as ReportGrouping,
                  }))
                }
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
              >
                <option value="date">Transaction Date</option>
                <option value="category">Expense Category</option>
                <option value="merchant">Merchant</option>
                <option value="payment_method">Payment Method</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 self-end rounded-md border border-border px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={config.reimbursementMode}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    reimbursementMode: e.target.checked,
                  }))
                }
              />
              <span>
                <strong>Reimbursement mode</strong> (require acknowledgement for
                previously reported expenses)
              </span>
            </label>
          </div>

          <div className="grid gap-2.5 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["includeCoverSummary", "Cover Financial Summary"],
                ["includeExpenseTable", "Detailed Expense Table"],
                ["includeCategoryBreakdown", "Category Breakdown"],
                ["includeTaxSummary", "Tax Summary"],
                ["includePaymentMethodSummary", "Payment Method Summary"],
                ["includeLineItems", "Individual Line Items"],
                ["includeReceiptAppendix", "Receipt Reference Appendix"],
                ["includeNotes", "Verification Notes"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs"
              >
                <input
                  type="checkbox"
                  checked={config[key]}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, [key]: e.target.checked }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Step 4 — Live Preview */}
      {step === 4 && (
        <div className="space-y-4">
          <ReportPreview report={previewCanonical} />
        </div>
      )}

      {/* Step 5 — Finalize & Save */}
      {step === 5 && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">
            Step 5: Save Draft or Finalize Report
          </h2>
          <p className="text-sm text-muted-foreground">
            You can save this report as an editable draft or finalize it now to
            lock an immutable financial snapshot and generate PDF, Excel, and
            CSV exports.
          </p>

          <div className="grid gap-3 rounded-lg border border-border bg-muted/20 p-4 text-xs sm:grid-cols-3">
            <div>
              <div className="text-muted-foreground">Selected Expenses</div>
              <div className="mt-1 font-mono text-base font-semibold">
                {previewCanonical.totals.expenseCount}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Net Total</div>
              <div className="mt-1 font-mono text-base font-semibold text-primary">
                {formatDisplayMoney(
                  previewCanonical.totals.netExpenseAmount,
                  currency
                )}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Known Tax</div>
              <div className="mt-1 font-mono text-base font-semibold">
                {formatDisplayMoney(
                  previewCanonical.totals.knownTaxAmount,
                  currency
                )}
              </div>
            </div>
          </div>

          {config.reimbursementMode && previouslyReportedCount > 0 && (
            <label className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
              <input
                type="checkbox"
                checked={ackPrior}
                onChange={(e) => setAckPrior(e.target.checked)}
              />
              {previouslyReportedCount} expense(s) were already included in
              finalized reports. Acknowledge to allow finalization.
            </label>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => saveOrFinalize(false)}
              disabled={Boolean(busy)}
            >
              {busy === "draft" ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-4 w-4" />
              )}
              Save as Draft
            </Button>
            <Button
              onClick={() => saveOrFinalize(true)}
              disabled={
                Boolean(busy) ||
                selectedExpenses.length === 0 ||
                (config.reimbursementMode &&
                  previouslyReportedCount > 0 &&
                  !ackPrior)
              }
            >
              {busy === "finalize" ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
              )}
              Finalize &amp; Open Exports
            </Button>
          </div>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Previous
        </Button>
        {step < 5 && (
          <Button
            size="sm"
            onClick={() => setStep((s) => Math.min(5, s + 1))}
          >
            Next
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
