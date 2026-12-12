"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useReceiptUpload } from "@/features/receipts/hooks/use-receipt-upload";
import { useReceiptProcessing } from "@/features/extraction/hooks/use-receipt-processing";
import { ReceiptUploadZone } from "@/features/receipts/components/receipt-upload-zone";
import { UploadQueue } from "@/features/receipts/components/upload-queue";
import { BatchProcessingPanel } from "@/features/extraction/components/batch-processing-panel";
import { ReceiptFilters } from "@/features/receipts/components/receipt-filters";
import { ReceiptTable } from "@/features/receipts/components/receipt-table";
import { ReceiptPreviewDialog } from "@/features/receipts/components/receipt-preview";
import { ExtractionResultDialog } from "@/features/extraction/components/extraction-result";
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

  const {
    processingMap,
    isBatchRunning,
    processSingleReceipt,
    processBatch,
  } = useReceiptProcessing();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewReceipt, setPreviewReceipt] = useState<ReceiptRecord | null>(
    null
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [extractionReceiptId, setExtractionReceiptId] = useState<string | null>(
    null
  );
  const [extractionOpen, setExtractionOpen] = useState(false);
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const eligibleIds = useMemo(
    () =>
      receipts
        .filter(
          (r) =>
            r.status === "uploaded" ||
            r.status === "failed" ||
            r.status === "duplicate"
        )
        .map((r) => r.id),
    [receipts]
  );

  const selectedEligibleIds = useMemo(
    () => selectedIds.filter((id) => eligibleIds.includes(id)),
    [selectedIds, eligibleIds]
  );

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

      <BatchProcessingPanel
        eligibleIds={eligibleIds}
        selectedEligibleIds={selectedEligibleIds}
        isBatchRunning={isBatchRunning}
        onProcessEligible={() => processBatch(eligibleIds)}
        onProcessSelected={() => processBatch(selectedEligibleIds)}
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
        processingMap={processingMap}
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onPreview={(receipt) => {
          setPreviewReceipt(receipt);
          setPreviewOpen(true);
        }}
        onViewExtraction={(id) => {
          setExtractionReceiptId(id);
          setExtractionOpen(true);
        }}
        onProcess={processSingleReceipt}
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

      <ExtractionResultDialog
        receiptId={extractionReceiptId}
        open={extractionOpen}
        onOpenChange={setExtractionOpen}
      />

      <ReceiptDeleteDialog
        receiptIds={deleteIds}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => {
          setSelectedIds([]);
          router.refresh();
        }}
      />
    </div>
  );
}
