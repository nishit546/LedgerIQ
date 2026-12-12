"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { ArrowRight, Check, Download, Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { APP_CONFIG } from "@/constants/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import { ImagePreview } from "@/features/receipts/components/image-preview";
import { ProcessingTimeline } from "@/features/receipts/components/processing-timeline";
import { ExtractionWarnings } from "@/features/extraction/components/extraction-warnings";
import {
  ExtractedLineItems,
  type LineItemRow,
} from "@/features/extraction/components/extracted-line-items";
import type { ValidationFlag } from "@/features/extraction/types/extraction.types";
import type { ReceiptRecord } from "@/features/receipts/services/receipt.service";
import {
  formatFileSize,
  formatMimeLabel,
} from "@/features/receipts/utils/file-format";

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

function mapBadge(status: string): { badge: ExpenseStatus; label: string } {
  switch (status) {
    case "verified":
      return { badge: "verified", label: "Verified" };
    case "extracted":
      return { badge: "verified", label: "Extracted" };
    case "needs_review":
      return { badge: "needs_review", label: "Needs review" };
    case "failed":
      return { badge: "flagged", label: "Failed" };
    case "duplicate":
      return { badge: "duplicate", label: "Duplicate" };
    case "processing":
      return { badge: "pending", label: "Processing" };
    default:
      return { badge: "pending", label: "Uploaded" };
  }
}

export interface ReceiptLinkedExpense {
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
  validation_flags: unknown;
  categories: { name: string } | Array<{ name: string }> | null;
}

export function ReceiptDetailsView({
  receipt,
  signedUrl,
  expense = null,
  lineItems = [],
}: {
  receipt: ReceiptRecord;
  signedUrl: string;
  expense?: ReceiptLinkedExpense | null;
  lineItems?: LineItemRow[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(receipt.original_filename);
  const [saving, setSaving] = useState(false);

  const badge = mapBadge(receipt.status);

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!nameInput.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/receipts/${receipt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalFilename: nameInput.trim() }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Unable to rename receipt.");
      } else {
        toast.success("Receipt label updated.");
        setEditing(false);
        router.refresh();
      }
    } catch {
      toast.error("Network error while renaming receipt.");
    } finally {
      setSaving(false);
    }
  }

  function handleDownload() {
    window.open(
      `/api/receipts/${receipt.id}/preview?download=true`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="rounded-xl border border-border bg-card p-5 lg:col-span-7">
        {receipt.mime_type === "application/pdf" ? (
          <LazyPdfPreview signedUrl={signedUrl} onDownload={handleDownload} />
        ) : (
          <ImagePreview
            signedUrl={signedUrl}
            filename={receipt.original_filename}
            onDownload={handleDownload}
          />
        )}
      </div>

      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            {editing ? (
              <form onSubmit={handleRename} className="flex flex-1 items-center gap-2">
                <Input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="h-8 text-xs"
                  aria-label="Receipt filename"
                />
                <Button type="submit" size="xs" disabled={saving}>
                  <Check className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setNameInput(receipt.original_filename);
                    setEditing(false);
                  }}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </Button>
              </form>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="truncate text-base font-semibold text-foreground">
                  {receipt.original_filename}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label="Rename receipt"
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
            <StatusBadge status={badge.badge} labelOverride={badge.label} />
          </div>

          <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Format</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground">
                {formatMimeLabel(receipt.mime_type)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">File size</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground tabular-nums">
                {formatFileSize(receipt.file_size)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Uploaded</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground">
                {receipt.uploaded_at.slice(0, 10)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Pages</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground tabular-nums">
                {receipt.page_count ?? "—"}
              </dd>
            </div>
          </dl>

          <div className="border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={handleDownload}
            >
              <Download className="size-3.5" aria-hidden="true" />
              Download original document
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <ProcessingTimeline
            status={receipt.status}
            uploadedAt={receipt.uploaded_at}
            processedAt={receipt.processed_at}
          />
        </div>

        {expense ? (
          <div className="space-y-4 rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Extracted Expense Summary
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  AI-extracted draft — requires human verification in Phase 08
                </p>
              </div>
              <Link
                href={APP_CONFIG.routes.expenses}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Expenses
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </div>

            <ExtractionWarnings
              flags={
                Array.isArray(expense.validation_flags)
                  ? (expense.validation_flags as ValidationFlag[])
                  : []
              }
            />

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-muted-foreground">Merchant</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {expense.merchant_name || "Missing"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Transaction date</dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {expense.transaction_date || "Missing"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Category</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {(Array.isArray(expense.categories)
                    ? expense.categories[0]?.name
                    : expense.categories?.name) ?? "Uncategorized"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Total amount</dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  {expense.total_amount !== null && expense.currency ? (
                    <FinancialAmount
                      amount={Number(expense.total_amount)}
                      currency={expense.currency}
                    />
                  ) : expense.total_amount !== null ? (
                    `${Number(expense.total_amount).toFixed(2)} (No currency)`
                  ) : (
                    "Missing"
                  )}
                </dd>
              </div>
            </dl>

            <ExtractedLineItems items={lineItems} currency={expense.currency} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
