"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EXTRACTION_CONFIG } from "@/constants/extraction-config";
import { runWithBoundedConcurrency } from "@/features/receipts/utils/upload-concurrency";

export type ActiveProcessStage =
  | "reading"
  | "extracting"
  | "failed"
  | "completed";

export interface ReceiptProcessingState {
  stage: ActiveProcessStage;
  error?: string;
}

export function useReceiptProcessing() {
  const router = useRouter();
  const [processingMap, setProcessingMap] = useState<
    Record<string, ReceiptProcessingState>
  >({});
  const [isBatchRunning, setIsBatchRunning] = useState(false);

  const processOne = useCallback(
    async (receiptId: string, isRetry = false): Promise<boolean> => {
      setProcessingMap((prev) => ({
        ...prev,
        [receiptId]: { stage: "extracting" },
      }));

      try {
        const endpoint = isRetry
          ? `/api/receipts/${receiptId}/retry`
          : `/api/receipts/${receiptId}/process`;

        const res = await fetch(endpoint, { method: "POST" });
        const json = (await res.json()) as { error?: string };

        if (!res.ok) {
          const message = json.error ?? "Extraction failed.";
          setProcessingMap((prev) => ({
            ...prev,
            [receiptId]: { stage: "failed", error: message },
          }));
          return false;
        }

        setProcessingMap((prev) => ({
          ...prev,
          [receiptId]: { stage: "completed" },
        }));
        return true;
      } catch {
        setProcessingMap((prev) => ({
          ...prev,
          [receiptId]: {
            stage: "failed",
            error: "Network error during extraction.",
          },
        }));
        return false;
      }
    },
    []
  );

  const processSingleReceipt = useCallback(
    async (receiptId: string, isRetry = false) => {
      const ok = await processOne(receiptId, isRetry);
      if (ok) {
        toast.success("Receipt extracted and draft expense created.");
      } else {
        toast.error("Receipt extraction failed. Check the status details.");
      }
      router.refresh();
    },
    [processOne, router]
  );

  const processBatch = useCallback(
    async (receiptIds: string[]) => {
      const uniqueIds = Array.from(new Set(receiptIds)).slice(
        0,
        EXTRACTION_CONFIG.maxBatchSize
      );
      if (uniqueIds.length === 0 || isBatchRunning) return;

      setIsBatchRunning(true);
      let succeeded = 0;
      let failed = 0;

      await runWithBoundedConcurrency(
        uniqueIds,
        EXTRACTION_CONFIG.maxConcurrentProcessing,
        async (id) => {
          const ok = await processOne(id, false);
          if (ok) succeeded += 1;
          else failed += 1;
        }
      );

      setIsBatchRunning(false);
      router.refresh();

      if (succeeded > 0) {
        toast.success(
          `${succeeded} ${succeeded === 1 ? "receipt" : "receipts"} extracted.`
        );
      }
      if (failed > 0) {
        toast.error(
          `${failed} ${failed === 1 ? "receipt" : "receipts"} failed extraction.`
        );
      }
    },
    [isBatchRunning, processOne, router]
  );

  return {
    processingMap,
    isBatchRunning,
    processSingleReceipt,
    processBatch,
  };
}
