"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  RotateCcw,
} from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/section-heading";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { ReceiptPreviewCard } from "@/components/shared/receipt-preview-card";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import {
  EXPENSE_CATEGORIES,
  SAMPLE_RECEIPTS,
  type SampleReceipt,
} from "@/features/landing/data/landing-data";

export function ProductPreview() {
  const [receipts, setReceipts] = useState<SampleReceipt[]>(SAMPLE_RECEIPTS);
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_RECEIPTS[0].id);

  const selectedReceipt = useMemo(
    () => receipts.find((item) => item.id === selectedId) ?? receipts[0],
    [receipts, selectedId]
  );

  // Deterministic report total excluding duplicate entries
  const reportSummary = useMemo(() => {
    const activeItems = receipts.filter((item) => item.status !== "duplicate");
    const totalAmount = activeItems.reduce(
      (sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0),
      0
    );
    const verifiedCount = receipts.filter(
      (item) => item.status === "verified"
    ).length;
    const flaggedCount = receipts.filter(
      (item) => item.status === "flagged" || item.status === "duplicate"
    ).length;

    return {
      totalAmount,
      includedCount: activeItems.length,
      verifiedCount,
      flaggedCount,
    };
  }, [receipts]);

  function updateSelectedField<K extends keyof SampleReceipt>(
    field: K,
    value: SampleReceipt[K]
  ) {
    setReceipts((prev) =>
      prev.map((item) =>
        item.id === selectedReceipt.id ? { ...item, [field]: value } : item
      )
    );
  }

  function markSelectedVerified() {
    setReceipts((prev) =>
      prev.map((item) => {
        if (item.id !== selectedReceipt.id) return item;
        const resolvedDate = item.date || "2026-11-20";
        return {
          ...item,
          date: resolvedDate,
          status: "verified" as ExpenseStatus,
          flagNote: undefined,
        };
      })
    );
  }

  function resetSampleData() {
    setReceipts(SAMPLE_RECEIPTS);
    setSelectedId(SAMPLE_RECEIPTS[0].id);
  }

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="interactive-preview"
        className="border-b border-border bg-surface py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              eyebrow="Interactive Product Preview"
              title="Inspect receipts, edit extracted fields, and preview the report."
              description="Switch between sample receipts below and edit fields locally to see how human-in-the-loop verification updates the report total."
            />
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">
                Local sample data · No live OCR
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetSampleData}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Column 1: Receipt Queue */}
            <div className="space-y-3 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Receipt queue ({receipts.length})
                </h3>
                <span className="text-xs text-muted-foreground">
                  {reportSummary.flaggedCount} flagged
                </span>
              </div>
              <div className="space-y-2.5" role="list" aria-label="Sample receipt queue">
                {receipts.map((receipt) => (
                  <div key={receipt.id} role="listitem">
                    <ReceiptPreviewCard
                      merchant={receipt.merchant}
                      date={receipt.date || "Missing date"}
                      category={receipt.category}
                      amount={receipt.amount}
                      currency={receipt.currency}
                      status={receipt.status}
                      fileName={receipt.fileName}
                      selected={receipt.id === selectedReceipt.id}
                      onClick={() => setSelectedId(receipt.id)}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Column 2 & 3: Preview + Editable Fields + Report Summary */}
            <div className="space-y-6 lg:col-span-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedReceipt.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="grid gap-6 rounded-xl border border-border bg-background p-5 md:grid-cols-2"
                >
                  {/* Simulated Receipt Document Panel */}
                  <div className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText
                            className="size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <span className="truncate font-mono text-xs font-medium text-foreground">
                            {selectedReceipt.fileName}
                          </span>
                        </div>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                          {selectedReceipt.fileType}
                        </span>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Source Receipt Details
                        </p>
                        {selectedReceipt.receiptLines.map((line) => (
                          <div
                            key={line.label}
                            className="flex items-start justify-between gap-3 border-b border-dashed border-border pb-2 text-xs last:border-b-0"
                          >
                            <span className="text-muted-foreground">
                              {line.label}
                            </span>
                            <span className="text-right font-medium text-foreground">
                              {line.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 rounded-md border border-border bg-background p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          Payment method
                        </span>
                        <span className="font-mono text-foreground">
                          {selectedReceipt.paymentMethod}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-muted-foreground">
                          Included tax
                        </span>
                        <FinancialAmount
                          amount={selectedReceipt.taxAmount}
                          currency={selectedReceipt.currency}
                          className="text-xs text-foreground"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Editable Extracted Fields */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-foreground">
                        Extracted Expense Fields
                      </h3>
                      <StatusBadge status={selectedReceipt.status} />
                    </div>

                    {selectedReceipt.flagNote ? (
                      <div
                        role="status"
                        className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                      >
                        {selectedReceipt.flagNote}
                      </div>
                    ) : null}

                    <div className="space-y-3">
                      <div>
                        <Label
                          htmlFor="preview-merchant"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Merchant
                        </Label>
                        <Input
                          id="preview-merchant"
                          value={selectedReceipt.merchant}
                          onChange={(e) =>
                            updateSelectedField("merchant", e.target.value)
                          }
                          className="mt-1 bg-surface text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label
                            htmlFor="preview-date"
                            className="text-xs font-medium text-muted-foreground"
                          >
                            Transaction date
                          </Label>
                          <Input
                            id="preview-date"
                            type="date"
                            value={selectedReceipt.date}
                            onChange={(e) =>
                              updateSelectedField("date", e.target.value)
                            }
                            className="mt-1 bg-surface font-mono text-xs"
                          />
                        </div>
                        <div>
                          <Label
                            htmlFor="preview-amount"
                            className="text-xs font-medium text-muted-foreground"
                          >
                            Amount ({selectedReceipt.currency})
                          </Label>
                          <Input
                            id="preview-amount"
                            type="number"
                            min={0}
                            step="0.01"
                            value={selectedReceipt.amount}
                            onChange={(e) => {
                              const parsed = Number.parseFloat(e.target.value);
                              updateSelectedField(
                                "amount",
                                Number.isNaN(parsed) ? 0 : parsed
                              );
                            }}
                            className="mt-1 bg-surface font-mono text-sm tabular-nums"
                          />
                        </div>
                      </div>

                      <div>
                        <Label
                          htmlFor="preview-category"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Category
                        </Label>
                        <Select
                          value={selectedReceipt.category}
                          onValueChange={(value) => {
                            if (value) {
                              updateSelectedField("category", value);
                            }
                          }}
                        >
                          <SelectTrigger
                            id="preview-category"
                            className="mt-1 w-full bg-surface text-sm"
                          >
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            {EXPENSE_CATEGORIES.map((category) => (
                              <SelectItem key={category} value={category}>
                                {category}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-muted-foreground">
                        Edits update the report preview locally
                      </span>
                      {selectedReceipt.status !== "verified" ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={markSelectedVerified}
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Mark verified
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Live Deterministic Report Preview Bar */}
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                    <FileSpreadsheet className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Draft Expense Report Preview
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {reportSummary.includedCount} active expenses included ·{" "}
                      {reportSummary.verifiedCount} verified · duplicates
                      excluded from total
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-medium text-muted-foreground">
                    Total Reimbursable
                  </p>
                  <FinancialAmount
                    amount={reportSummary.totalAmount}
                    currency="INR"
                    className="text-xl font-semibold text-foreground"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
