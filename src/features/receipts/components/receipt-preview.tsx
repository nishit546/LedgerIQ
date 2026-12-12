"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/shared/error-state";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import { ImagePreview } from "@/features/receipts/components/image-preview";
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

function mapReceiptStatus(status: string): { badge: ExpenseStatus; label: string } {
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
    default:
      return { badge: "pending", label: "Uploaded" };
  }
}

interface ReceiptPreviewDialogProps {
  receipt: ReceiptRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReceiptPreviewDialog({
  receipt,
  open,
  onOpenChange,
}: ReceiptPreviewDialogProps) {
  const [previewState, setPreviewState] = useState<{
    receiptId: string;
    signedUrl: string | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!open || !receipt) {
      return;
    }

    let cancelled = false;
    const currentId = receipt.id;

    fetch(`/api/receipts/${currentId}/preview`)
      .then(async (res) => {
        const json = (await res.json()) as {
          signedUrl?: string;
          error?: string;
        };
        if (!res.ok || !json.signedUrl) {
          throw new Error(json.error ?? "Unable to load receipt preview.");
        }
        if (!cancelled) {
          setPreviewState({
            receiptId: currentId,
            signedUrl: json.signedUrl,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewState({
            receiptId: currentId,
            signedUrl: null,
            error:
              err instanceof Error ? err.message : "Preview unavailable.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, receipt]);

  const isCurrent = Boolean(receipt && previewState?.receiptId === receipt.id);
  const loading = open && Boolean(receipt) && !isCurrent;
  const signedUrl = isCurrent ? (previewState?.signedUrl ?? null) : null;
  const error = isCurrent ? (previewState?.error ?? null) : null;

  async function handleDownload() {
    if (!receipt) return;
    try {
      const res = await fetch(`/api/receipts/${receipt.id}/preview?download=true`);
      const json = (await res.json()) as { signedUrl?: string };
      if (json.signedUrl) {
        window.open(json.signedUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      // Ignore download errors
    }
  }

  const badge = receipt ? mapReceiptStatus(receipt.status) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="truncate text-base">
            {receipt?.original_filename ?? "Receipt Preview"}
          </DialogTitle>
          {receipt ? (
            <DialogDescription className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono">{formatMimeLabel(receipt.mime_type)}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                {formatFileSize(receipt.file_size)}
              </span>
              <span>·</span>
              <span className="font-mono">{receipt.uploaded_at.slice(0, 10)}</span>
              {receipt.page_count ? (
                <>
                  <span>·</span>
                  <span>{receipt.page_count} pages</span>
                </>
              ) : null}
              {badge ? (
                <StatusBadge
                  status={badge.badge}
                  labelOverride={badge.label}
                  className="ml-1"
                />
              ) : null}
            </DialogDescription>
          ) : null}
        </DialogHeader>

        {loading ? (
          <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
            Generating secure preview...
          </div>
        ) : error ? (
          <ErrorState description={error} />
        ) : signedUrl && receipt ? (
          receipt.mime_type === "application/pdf" ? (
            <LazyPdfPreview signedUrl={signedUrl} onDownload={handleDownload} />
          ) : (
            <ImagePreview
              signedUrl={signedUrl}
              filename={receipt.original_filename}
              onDownload={handleDownload}
            />
          )
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
