import Link from "next/link";
import { ArrowRight, FileSpreadsheet, FileText, Sparkles } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge } from "@/components/shared/status-badge";
import { SAMPLE_RECEIPTS } from "@/features/landing/data/landing-data";

export function Hero() {
  const sampleBatch = SAMPLE_RECEIPTS.slice(0, 3);
  const sampleTotal = sampleBatch.reduce((sum, item) => sum + item.amount, 0);

  return (
    <section
      id="product"
      className="border-b border-border bg-surface py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            AI-Powered Expense Automation · Edvinci AI Hackathon 2026
          </p>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
            From a pile of receipts to a finished expense report.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Upload your receipts, let LedgerIQ organize the details, verify your
            expenses and create professional reports—all in one streamlined
            workspace.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={APP_CONFIG.routes.register}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-brand-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
            >
              Get started
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-border bg-background px-6 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
            >
              See how it works
            </a>
          </div>
        </div>

        {/* Product Transformation Visual (HTML/CSS with Sample Data) */}
        <div className="mt-12 rounded-2xl border border-border bg-background p-4 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
              <span>Receipt-to-Report Transformation</span>
            </div>
            <span className="rounded-md border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Sample data · Planned workflow preview
            </span>
          </div>

          <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
            {/* Left: Raw Receipt Stack */}
            <div className="space-y-2.5 lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1. Unorganized receipts
              </p>
              {sampleBatch.map((receipt) => (
                <div
                  key={receipt.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted font-mono text-[10px] font-semibold text-muted-foreground">
                      {receipt.fileType}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-foreground">
                        {receipt.fileName}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {receipt.merchant}
                      </p>
                    </div>
                  </div>
                  <FileText
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>
              ))}
            </div>

            {/* Middle: Arrow Connector */}
            <div className="flex items-center justify-center lg:col-span-1">
              <div className="flex size-9 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-2xs">
                <ArrowRight
                  className="size-4 rotate-90 lg:rotate-0"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Right: Structured Expense Report */}
            <div className="rounded-xl border border-border bg-surface p-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      November Business Travel Report
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      3 extracted entries · Multi-currency ready (INR)
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-muted-foreground">
                    Report Total
                  </p>
                  <FinancialAmount
                    amount={sampleTotal}
                    currency="INR"
                    className="text-base font-semibold text-foreground"
                  />
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-medium text-muted-foreground">
                      <th className="pb-2 pr-3 font-medium">Merchant</th>
                      <th className="pb-2 pr-3 font-medium">Date</th>
                      <th className="pb-2 pr-3 font-medium">Category</th>
                      <th className="pb-2 pr-3 text-right font-medium">
                        Amount
                      </th>
                      <th className="pb-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sampleBatch.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-3 font-medium text-foreground">
                          {item.merchant}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-muted-foreground">
                          {item.date || "Missing"}
                        </td>
                        <td className="py-2.5 pr-3 text-muted-foreground">
                          {item.category}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-foreground">
                          <FinancialAmount
                            amount={item.amount}
                            currency={item.currency}
                          />
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusBadge status={item.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
