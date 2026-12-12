import Link from "next/link";
import { AlertCircle, CheckCircle2, FileText } from "lucide-react";
import type { CanonicalReportData } from "../types/report.types";
import {
  formatDisplayMoney,
  formatIsoPeriod,
} from "../utils/report-formatting";

export function ReportPreview({ report }: { report: CanonicalReportData }) {
  const isDraft = report.status === "draft";

  return (
    <div className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-2xs sm:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-start">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              LQ
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              LedgerIQ
            </span>
            <span className="text-xs text-muted-foreground">
              · Intelligence behind every expense
            </span>
          </div>
          <h2 className="mt-3 text-xl font-semibold tracking-tight text-foreground">
            {report.reportName}
          </h2>
          {report.description && (
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {report.description}
            </p>
          )}
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <span className="font-mono text-sm font-semibold text-foreground">
            {report.reportNumber}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              isDraft
                ? "bg-amber-50 text-amber-800 border border-amber-200"
                : report.status === "archived"
                  ? "bg-muted text-muted-foreground border border-border"
                  : "bg-emerald-50 text-emerald-800 border border-emerald-200"
            }`}
          >
            {isDraft ? (
              <>
                <AlertCircle className="h-3 w-3" />
                Draft Preview (Mutable)
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3 w-3" />
                {report.status === "archived" ? "Archived Snapshot" : "Finalized Snapshot"}
              </>
            )}
          </span>
        </div>
      </div>

      {/* Metadata Grid */}
      <dl className="grid gap-3 rounded-lg border border-border bg-muted/20 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Prepared By</dt>
          <dd className="mt-0.5 font-medium text-foreground">
            {report.preparedBy.name}
          </dd>
        </div>
        {report.preparedFor && (
          <div>
            <dt className="text-muted-foreground">Prepared For</dt>
            <dd className="mt-0.5 font-medium text-foreground">
              {report.preparedFor}
            </dd>
          </div>
        )}
        {report.businessName && (
          <div>
            <dt className="text-muted-foreground">Business / Project</dt>
            <dd className="mt-0.5 font-medium text-foreground">
              {report.businessName}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-muted-foreground">Reporting Period</dt>
          <dd className="mt-0.5 font-medium text-foreground">
            {formatIsoPeriod(report.periodStart, report.periodEnd)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Currency</dt>
          <dd className="mt-0.5 font-mono font-medium text-foreground">
            {report.currency}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Finalized Date</dt>
          <dd className="mt-0.5 font-medium text-foreground">
            {report.finalizedAt ? report.finalizedAt.slice(0, 10) : "Not finalized"}
          </dd>
        </div>
      </dl>

      {/* Financial Overview */}
      {report.config.includeCoverSummary && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">
            Financial Overview
          </h3>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Expenses</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {report.totals.expenseCount}
              </div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">
                Gross Expenses
              </div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {formatDisplayMoney(
                  report.totals.grossExpenseAmount,
                  report.currency
                )}
              </div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">
                Refunds ({report.totals.refundCount})
              </div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums text-amber-700">
                {report.totals.refundAmount > 0
                  ? `-${formatDisplayMoney(report.totals.refundAmount, report.currency)}`
                  : formatDisplayMoney(0, report.currency)}
              </div>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
              <div className="text-[11px] text-muted-foreground">Net Total</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums text-primary">
                {formatDisplayMoney(
                  report.totals.netExpenseAmount,
                  report.currency
                )}
              </div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">
                Known Recorded Tax
              </div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {formatDisplayMoney(
                  report.totals.knownTaxAmount,
                  report.currency
                )}
              </div>
            </div>
          </div>
          {report.totals.expensesWithMissingTax > 0 && (
            <p className="text-xs text-muted-foreground">
              Note: {report.totals.expensesWithMissingTax} expense(s) do not
              have tax amounts recorded; Known Recorded Tax reflects recorded
              tax amounts only.
            </p>
          )}
        </div>
      )}

      {/* Detailed Expense Table */}
      {report.config.includeExpenseTable && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">
            Expense Details ({report.expenses.length})
          </h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-3 py-2.5 font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">Date</th>
                  <th className="px-3 py-2.5 font-medium">Merchant</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Receipt #</th>
                  <th className="px-3 py-2.5 font-medium">Payment</th>
                  <th className="px-3 py-2.5 text-right font-medium">Tax</th>
                  <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.expenses.map((exp, idx) => (
                  <tr key={exp.expenseId} className="hover:bg-muted/20">
                    <td className="px-3 py-2 font-mono text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {exp.transactionDate || "—"}
                    </td>
                    <td className="px-3 py-2 font-medium text-foreground">
                      <Link
                        href={`/expenses/${exp.expenseId}`}
                        className="hover:underline"
                      >
                        {exp.merchantName}
                      </Link>
                      {exp.isRefund && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          Refund
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {exp.categoryName}
                    </td>
                    <td className="px-3 py-2 font-mono text-muted-foreground">
                      {exp.receiptNumber || "—"}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {exp.paymentMethod || "—"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                      {exp.taxStatus === "missing"
                        ? "N/A"
                        : formatDisplayMoney(exp.taxAmount, report.currency)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {formatDisplayMoney(exp.totalAmount, report.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Category & Payment Method Summaries */}
      <div className="grid gap-6 lg:grid-cols-2">
        {report.config.includeCategoryBreakdown &&
          report.categoryBreakdown.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                Category Breakdown
              </h3>
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="px-3 py-2 font-medium">Category</th>
                      <th className="px-3 py-2 text-right font-medium">Count</th>
                      <th className="px-3 py-2 text-right font-medium">
                        Net Amount
                      </th>
                      {!report.totals.hasAnyNegativeOrRefund && (
                        <th className="px-3 py-2 text-right font-medium">
                          Share
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.categoryBreakdown.map((cat) => (
                      <tr key={cat.categoryName}>
                        <td className="px-3 py-2 font-medium">
                          {cat.categoryName}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {cat.expenseCount}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-medium tabular-nums">
                          {formatDisplayMoney(cat.netAmount, report.currency)}
                        </td>
                        {!report.totals.hasAnyNegativeOrRefund && (
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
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
          )}

        {report.config.includePaymentMethodSummary &&
          report.paymentMethodBreakdown.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                Payment Method Summary
              </h3>
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="px-3 py-2 font-medium">Method</th>
                      <th className="px-3 py-2 text-right font-medium">Count</th>
                      <th className="px-3 py-2 text-right font-medium">
                        Net Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.paymentMethodBreakdown.map((pm) => (
                      <tr key={pm.paymentMethod}>
                        <td className="px-3 py-2 font-medium">
                          {pm.paymentMethod}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {pm.expenseCount}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-medium tabular-nums">
                          {formatDisplayMoney(pm.netAmount, report.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
      </div>

      {/* Receipt References */}
      {report.config.includeReceiptAppendix &&
        report.receiptReferences.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">
              Receipt Reference Appendix
            </h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {report.receiptReferences.map((ref) => (
                <Link
                  key={`${ref.receiptId}-${ref.expenseId}`}
                  href={`/receipts/${ref.receiptId}`}
                  className="flex items-start gap-2.5 rounded-lg border border-border p-3 text-xs transition-colors hover:bg-muted/40"
                >
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">
                      {ref.originalFilename}
                    </div>
                    <div className="text-muted-foreground">
                      {ref.merchantName} · {ref.transactionDate}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
    </div>
  );
}
