"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useReceiptUpload } from "@/features/receipts/hooks/use-receipt-upload";
import { ReceiptUploadZone } from "@/features/receipts/components/receipt-upload-zone";
import { UploadQueue } from "@/features/receipts/components/upload-queue";
import { ReceiptFilters } from "@/features/receipts/components/receipt-filters";
import { ReceiptTable } from "@/features/receipts/components/receipt-table";
import { ReceiptPreviewDialog } from "@/features/receipts/components/receipt-preview";
import { ReceiptDeleteDialog } from "@/features/receipts/components/receipt-delete-dialog";
import type { ReceiptRecord } from "@/features/receipts/services/receipt.service";

interface ReceiptsWorkspaceProps {
  receipts: ReceiptRecord[];
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  initialSearch: string;
  initialStatus: string;
  initialMime: string;
  initialDateRange: string;
  initialSort: string;
  searchParams: Record<string, string | undefined>;
}

export function ReceiptsWorkspace({
  receipts,
  page,
  pageSize,
  hasNextPage,
  initialSearch,
  initialStatus,
  initialMime,
  initialDateRange,
  initialSort,
  searchParams,
}: ReceiptsWorkspaceProps) {
  const router = useRouter();
  const {
    queue,
    summary,
    isUploadingBatch,
    addFiles,
    startUpload,
    retryItem,
    keepDuplicate,
    cancelItem,
    removeItem,
    clearQueue,
  } = useReceiptUpload();

  const [previewReceipt, setPreviewReceipt] = useState<ReceiptRecord | null>(
    null
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function handleViewDuplicate(duplicateOfId: string) {
    const localMatch = receipts.find((r) => r.id === duplicateOfId);
    if (localMatch) {
      setPreviewReceipt(localMatch);
      setPreviewOpen(true);
      return;
    }

    try {
      const res = await fetch(`/api/receipts/${duplicateOfId}`);
      const json = (await res.json()) as {
        receipt?: ReceiptRecord;
        error?: string;
      };
      if (!res.ok || !json.receipt) {
        toast.error(json.error ?? "Original receipt could not be found.");
        return;
      }
      setPreviewReceipt(json.receipt);
      setPreviewOpen(true);
    } catch {
      toast.error("Unable to load original receipt.");
    }
  }

  const hasActiveFilters =
    Boolean(initialSearch) ||
    initialStatus !== "all" ||
    initialMime !== "all" ||
    initialDateRange !== "all";

  return (
    <div className="space-y-6">
      <ReceiptUploadZone
        onFilesSelected={addFiles}
        disabled={isUploadingBatch}
      />

      <UploadQueue
        queue={queue}
        summary={summary}
        isUploadingBatch={isUploadingBatch}
        onStartUpload={startUpload}
        onClearQueue={clearQueue}
        onRetry={retryItem}
        onCancel={cancelItem}
        onRemove={removeItem}
        onKeepDuplicate={keepDuplicate}
      />

      <ReceiptFilters
        initialSearch={initialSearch}
        initialStatus={initialStatus}
        initialMime={initialMime}
        initialDateRange={initialDateRange}
        initialSort={initialSort}
      />

      <ReceiptTable
        receipts={receipts}
        page={page}
        pageSize={pageSize}
        hasNextPage={hasNextPage}
        hasActiveFilters={hasActiveFilters}
        searchParams={searchParams}
        onPreview={(receipt) => {
          setPreviewReceipt(receipt);
          setPreviewOpen(true);
        }}
        onViewDuplicate={handleViewDuplicate}
        onDeleteRequest={(ids) => {
          setDeleteIds(ids);
          setDeleteOpen(true);
        }}
      />

      <ReceiptPreviewDialog
        receipt={previewReceipt}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
      />

      <ReceiptDeleteDialog
        receiptIds={deleteIds}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => router.refresh()}
      />
    </div>
  );
}
