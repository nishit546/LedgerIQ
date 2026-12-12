"use client";

import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  UploadBatchSummary,
  UploadQueueItem,
} from "@/features/receipts/types/upload.types";
import { UploadQueueItemRow } from "@/features/receipts/components/upload-queue-item";

interface UploadQueueProps {
  queue: UploadQueueItem[];
  summary: UploadBatchSummary;
  isUploadingBatch: boolean;
  onStartUpload: () => void;
  onClearQueue: () => void;
  onRetry: (localId: string) => void;
  onCancel: (localId: string) => void;
  onRemove: (localId: string) => void;
  onKeepDuplicate: (localId: string) => void;
}

export function UploadQueue({
  queue,
  summary,
  isUploadingBatch,
  onStartUpload,
  onClearQueue,
  onRetry,
  onCancel,
  onRemove,
  onKeepDuplicate,
}: UploadQueueProps) {
  if (queue.length === 0) {
    return null;
  }

  const readyCount = queue.filter((i) => i.status === "ready").length;

  return (
    <section
      aria-label="Receipt upload queue"
      className="rounded-xl border border-border bg-card p-5 shadow-2xs"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Upload Queue ({summary.total})
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {summary.uploading} uploading · {summary.uploaded} uploaded ·{" "}
            {summary.duplicates} duplicates · {summary.failed} failed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearQueue}
            disabled={isUploadingBatch}
          >
            Clear queue
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onStartUpload}
            disabled={readyCount === 0 || isUploadingBatch}
          >
            {isUploadingBatch ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="size-3.5" aria-hidden="true" />
                Upload {readyCount > 0 ? `(${readyCount})` : ""}
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {queue.map((item) => (
          <UploadQueueItemRow
            key={item.localId}
            item={item}
            onRetry={onRetry}
            onCancel={onCancel}
            onRemove={onRemove}
            onKeepDuplicate={onKeepDuplicate}
          />
        ))}
      </div>
    </section>
  );
}
