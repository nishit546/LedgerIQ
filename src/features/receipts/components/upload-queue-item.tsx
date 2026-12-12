"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { UPLOAD_CONFIG } from "@/constants/upload-config";
import type { UploadQueueItem } from "@/features/receipts/types/upload.types";
import {
  formatFileSize,
  formatMimeLabel,
} from "@/features/receipts/utils/file-format";
import { Button } from "@/components/ui/button";

interface UploadQueueItemRowProps {
  item: UploadQueueItem;
  onRetry: (localId: string) => void;
  onCancel: (localId: string) => void;
  onRemove: (localId: string) => void;
  onKeepDuplicate: (localId: string) => void;
}

export function UploadQueueItemRow({
  item,
  onRetry,
  onCancel,
  onRemove,
  onKeepDuplicate,
}: UploadQueueItemRowProps) {
  const canRetry =
    (item.status === "failed" || item.status === "cancelled") &&
    item.retryable &&
    item.retryCount < UPLOAD_CONFIG.maxRetryAttempts;

  return (
    <div className="rounded-lg border border-border bg-background p-3.5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          {item.previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.previewUrl}
              alt=""
              className="size-10 shrink-0 rounded-md border border-border object-cover"
            />
          ) : (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground">
              <FileText className="size-4" aria-hidden="true" />
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              {item.originalFilename}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span className="font-mono">{formatMimeLabel(item.mimeType)}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                {formatFileSize(item.fileSize)}
              </span>
              {item.pageCount ? (
                <>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {item.pageCount} {item.pageCount === 1 ? "page" : "pages"}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {item.status === "validating" ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Validating
            </span>
          ) : null}

          {item.status === "ready" ? (
            <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
              Ready
            </span>
          ) : null}

          {item.status === "uploading" ? (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-medium text-primary tabular-nums">
                {item.progress}%
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onCancel(item.localId)}
                aria-label={`Cancel ${item.originalFilename}`}
              >
                <X className="size-3.5" aria-hidden="true" />
                Cancel
              </Button>
            </div>
          ) : null}

          {item.status === "uploaded" ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
              <CheckCircle2 className="size-3" aria-hidden="true" />
              Uploaded
            </span>
          ) : null}

          {item.status === "duplicate" ? (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onKeepDuplicate(item.localId)}
              >
                Keep anyway
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onRemove(item.localId)}
              >
                Skip
              </Button>
            </div>
          ) : null}

          {canRetry ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => onRetry(item.localId)}
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              Retry
            </Button>
          ) : null}

          {item.status !== "uploading" && item.status !== "duplicate" ? (
            <button
              type="button"
              onClick={() => onRemove(item.localId)}
              aria-label={`Remove ${item.originalFilename}`}
              className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {item.status === "uploading" ? (
        <div
          role="progressbar"
          aria-valuenow={item.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full bg-primary transition-[width] duration-150"
            style={{ width: `${item.progress}%` }}
          />
        </div>
      ) : null}

      {item.errorMessage ? (
        <p
          role="status"
          className="mt-2 flex items-center gap-1.5 text-xs text-destructive"
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{item.errorMessage}</span>
        </p>
      ) : null}
    </div>
  );
}
