"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, Loader2 } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import { ImagePreview } from "@/features/receipts/components/image-preview";
import { ExtractionWarnings } from "@/features/extraction/components/extraction-warnings";
import {
  ExtractedLineItems,
  type LineItemRow,
} from "@/features/extraction/components/extracted-line-items";
import type { ValidationFlag } from "@/features/extraction/types/extraction.types";

const LazyPdfPreview = dynamic(
  () =>
    import("@/features/receipts/components/pdf-preview").then(
      (mod) => mod.PdfPreview
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
        Loading PDF viewer...
      </div>
    ),
  }
);

interface ExtractionPayload {
  receipt: {
    id: string;
    original_filename: string;
    mime_type: string;
    status: string;
    extraction_metadata: {
      processingMethod?: string;
      durationMs?: number;
      modelName?: string;
    } | null;
  };
  expense: {
    id: string;
    merchant_name: string | null;
    receipt_number: string | null;
    transaction_date: string | null;
    currency: string | null;
    subtotal: number | null;
    tax_amount: number | null;
    discount_amount: number | null;
    total_amount: number | null;
    payment_method: string | null;
    status: string;
    extraction_method: string | null;
    validation_flags: ValidationFlag[] | null;
    categories: { name: string } | Array<{ name: string }> | null;
  } | null;
  lineItems: LineItemRow[];
}

function renderAmountOrMissing(
  amount: number | null,
  currency: string | null
) {
  if (amount === null) {
    return <span className="text-muted-foreground">Missing</span>;
  }
  if (!currency) {
    return (
      <span className="font-mono tabular-nums">
        {Number(amount).toFixed(2)} (No currency)
      </span>
    );
  }
  return <FinancialAmount amount={Number(amount)} currency={currency} />;
}

export function ExtractionResultDialog({
  receiptId,
  open,
  onOpenChange,
}: {
  receiptId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, setState] = useState<{
    id: string;
    data: ExtractionPayload | null;
    signedUrl: string | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!open || !receiptId) return;

    let cancelled = false;
    const currentId = receiptId;

    Promise.all([
      fetch(`/api/receipts/${currentId}/processing`).then(async (r) => {
        const j = (await r.json()) as ExtractionPayload & { error?: string };
        if (!r.ok) throw new Error(j.error ?? "Failed to load extraction.");
        return j;
      }),
      fetch(`/api/receipts/${currentId}/preview`).then(async (r) => {
        const j = (await r.json()) as { signedUrl?: string };
        return j.signedUrl ?? null;
      }),
    ])
      .then(([data, signedUrl]) => {
        if (!cancelled) {
          setState({ id: currentId, data, signedUrl, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setState({
            id: currentId,
            data: null,
            signedUrl: null,
            error:
              err instanceof Error ? err.message : "Unable to load extraction.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, receiptId]);

  const isCurrent = Boolean(receiptId && state?.id === receiptId);
  const loading = open && Boolean(receiptId) && !isCurrent;
  const payload = isCurrent ? state?.data ?? null : null;
  const signedUrl = isCurrent ? state?.signedUrl ?? null : null;
  const error = isCurrent ? state?.error ?? null : null;

  const expense = payload?.expense;
  const categoryObj = expense?.categories
    ? Array.isArray(expense.categories)
      ? expense.categories[0]
      : expense.categories
    : null;

  const badgeStatus: ExpenseStatus =
    expense?.status === "verified"
      ? "verified"
      : expense?.status === "needs_review"
        ? "needs_review"
        : "pending";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="truncate text-base">
            Extracted Receipt Details
          </DialogTitle>
          <DialogDescription className="text-xs">
            Read-only extraction preview. Verify or edit fields in the Expenses
            workspace.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
            Loading extraction results...
          </div>
        ) : error ? (
          <ErrorState description={error} />
        ) : payload ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Original Receipt Preview */}
            <div className="lg:col-span-6">
              {signedUrl ? (
                payload.receipt.mime_type === "application/pdf" ? (
                  <LazyPdfPreview
                    signedUrl={signedUrl}
                    onDownload={() =>
                      window.open(signedUrl, "_blank", "noopener,noreferrer")
                    }
                  />
                ) : (
                  <ImagePreview
                    signedUrl={signedUrl}
                    filename={payload.receipt.original_filename}
                    onDownload={() =>
                      window.open(signedUrl, "_blank", "noopener,noreferrer")
                    }
                  />
                )
              ) : (
                <ErrorState description="Document preview URL unavailable." />
              )}
            </div>

            {/* Right: Extracted Financial Fields */}
            <div className="space-y-5 lg:col-span-6">
              {!expense ? (
                <ErrorState
                  title="No extracted expense yet"
                  description="Run extraction on this receipt to generate structured financial fields."
                />
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {expense.merchant_name || "Missing merchant"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Method:{" "}
                        <span className="font-mono">
                          {expense.extraction_method ?? "unknown"}
                        </span>
                        {payload.receipt.extraction_metadata?.durationMs
                          ? ` · ${payload.receipt.extraction_metadata.durationMs}ms`
                          : ""}
                      </p>
                    </div>
                    <StatusBadge
                      status={badgeStatus}
                      labelOverride={
                        expense.status === "verified"
                          ? "Verified"
                          : expense.status === "needs_review"
                            ? "Needs review"
                            : "Draft (Unverified)"
                      }
                    />
                  </div>

                  <ExtractionWarnings
                    flags={
                      Array.isArray(expense.validation_flags)
                        ? expense.validation_flags
                        : []
                    }
                  />

                  <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-4 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Transaction date</dt>
                      <dd className="mt-0.5 font-mono font-medium text-foreground">
                        {expense.transaction_date || "Missing"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Receipt / Inv #</dt>
                      <dd className="mt-0.5 font-mono font-medium text-foreground">
                        {expense.receipt_number || "Missing"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Suggested category</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {categoryObj?.name ?? "Uncategorized"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Payment method</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {expense.payment_method || "Missing"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Subtotal</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {renderAmountOrMissing(expense.subtotal, expense.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Tax</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {renderAmountOrMissing(expense.tax_amount, expense.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Discount</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {renderAmountOrMissing(
                          expense.discount_amount,
                          expense.currency
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Total amount</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-foreground">
                        {renderAmountOrMissing(
                          expense.total_amount,
                          expense.currency
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Extracted Line Items ({payload.lineItems.length})
                    </p>
                    <ExtractedLineItems
                      items={payload.lineItems}
                      currency={expense.currency}
                    />
                  </div>

                  <div className="flex justify-end border-t border-border pt-3">
                    <Link
                      href={APP_CONFIG.routes.expenses}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      Open Expenses workspace
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
