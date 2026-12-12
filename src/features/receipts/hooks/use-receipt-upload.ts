"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UPLOAD_CONFIG } from "@/constants/upload-config";
import type {
  DuplicateMatchInfo,
  UploadBatchSummary,
  UploadQueueItem,
} from "@/features/receipts/types/upload.types";
import { validateReceiptFileBytes } from "@/features/receipts/utils/file-validation";
import { computeSha256Hex } from "@/features/receipts/utils/file-hash";
import { runWithBoundedConcurrency } from "@/features/receipts/utils/upload-concurrency";
import {
  extractPdfPageCountClient,
  uploadFileToSignedUrl,
  UploadTransportError,
} from "@/features/receipts/services/upload.service";

export function useReceiptUpload() {
  const router = useRouter();
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = previewUrlsRef.current;
    const controllers = abortControllersRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    };
  }, []);

  const updateItem = useCallback(
    (localId: string, patch: Partial<UploadQueueItem>) => {
      setQueue((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, ...patch } : item
        )
      );
    },
    []
  );

  const addFiles = useCallback(
    async (incomingFiles: File[]) => {
      if (incomingFiles.length === 0) return;

      const availableSlots = Math.max(
        0,
        UPLOAD_CONFIG.maxFilesPerBatch - queue.length
      );
      if (availableSlots === 0) {
        toast.error(
          `Maximum batch limit of ${UPLOAD_CONFIG.maxFilesPerBatch} files reached.`
        );
        return;
      }

      const currentBatchBytes = queue.reduce((sum, i) => sum + i.fileSize, 0);
      const accepted: File[] = [];
      let runningBytes = currentBatchBytes;

      for (const f of incomingFiles.slice(0, availableSlots)) {
        if (runningBytes + f.size > UPLOAD_CONFIG.maxBatchSizeBytes) {
          toast.warning(
            `Skipped "${f.name}": combined batch size cannot exceed 100 MB.`
          );
          continue;
        }
        runningBytes += f.size;
        accepted.push(f);
      }

      if (incomingFiles.length > availableSlots) {
        toast.warning(
          `Only ${availableSlots} file(s) allowed. Maximum ${UPLOAD_CONFIG.maxFilesPerBatch} files per batch.`
        );
      }

      if (accepted.length === 0) return;

      const newItems: UploadQueueItem[] = accepted.map((file) => {
        const localId = crypto.randomUUID();
        const isImage = file.type.startsWith("image/");
        const previewUrl = isImage ? URL.createObjectURL(file) : null;
        if (previewUrl) {
          previewUrlsRef.current.add(previewUrl);
        }

        return {
          localId,
          file,
          originalFilename: file.name,
          fileSize: file.size,
          mimeType: file.type || "application/octet-stream",
          fileHash: null,
          pageCount: null,
          previewUrl,
          validationError: null,
          progress: 0,
          status: "validating",
          errorMessage: null,
          retryCount: 0,
          retryable: false,
          duplicateMatch: null,
          receiptId: null,
        };
      });

      setQueue((prev) => [...prev, ...newItems]);

      // Validate magic bytes, compute SHA-256, and extract PDF page count per file.
      for (const item of newItems) {
        try {
          const buffer = await item.file.arrayBuffer();
          const bytes = new Uint8Array(buffer);

          const validation = validateReceiptFileBytes({
            bytes,
            fileSize: item.fileSize,
            mimeType: item.mimeType,
            filename: item.originalFilename,
          });

          if (!validation.valid || !validation.detectedMime) {
            updateItem(item.localId, {
              status: "failed",
              validationError: validation.error,
              errorMessage: validation.error,
              retryable: false,
            });
            continue;
          }

          const fileHash = await computeSha256Hex(bytes);

          // Check for exact duplicate already in the current upload queue
          const inBatchDup = queue.find(
            (existing) =>
              existing.localId !== item.localId &&
              existing.fileHash === fileHash &&
              existing.status !== "failed" &&
              existing.status !== "cancelled"
          );
          if (inBatchDup) {
            updateItem(item.localId, {
              status: "duplicate",
              fileHash,
              errorMessage: `Duplicate of "${inBatchDup.originalFilename}" already in this batch.`,
              retryable: false,
            });
            continue;
          }

          let pageCount: number | null = null;
          if (validation.detectedMime === "application/pdf") {
            pageCount = await extractPdfPageCountClient(bytes);
          }

          updateItem(item.localId, {
            status: "ready",
            mimeType: validation.detectedMime,
            fileHash,
            pageCount,
            validationError: null,
            errorMessage: null,
          });
        } catch {
          updateItem(item.localId, {
            status: "failed",
            errorMessage: "Unable to read file for validation.",
            retryable: false,
          });
        }
      }
    },
    [queue, updateItem]
  );

  const uploadSingleItem = useCallback(
    async (
      item: UploadQueueItem,
      allowDuplicate = false
    ): Promise<"uploaded" | "duplicate" | "failed" | "cancelled"> => {
      if (!item.fileHash) {
        updateItem(item.localId, {
          status: "failed",
          errorMessage: "Missing file hash; please re-select this file.",
          retryable: false,
        });
        return "failed";
      }

      const controller = new AbortController();
      abortControllersRef.current.set(item.localId, controller);
      updateItem(item.localId, {
        status: "uploading",
        progress: 0,
        errorMessage: null,
      });

      let storagePathToClean: string | null = null;

      try {
        // 1. Initialize upload & check exact SHA-256 duplicates
        const initRes = await fetch("/api/receipts/upload/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            originalFilename: item.originalFilename,
            mimeType: item.mimeType,
            fileSize: item.fileSize,
            fileHash: item.fileHash,
            pageCount: item.pageCount,
            allowDuplicate,
          }),
        });

        const initJson = (await initRes.json()) as {
          error?: string;
          duplicate?: boolean;
          existingReceipt?: DuplicateMatchInfo;
          receiptId?: string;
          storagePath?: string;
          signedUrl?: string;
          duplicateOf?: string | null;
        };

        if (!initRes.ok) {
          updateItem(item.localId, {
            status: "failed",
            errorMessage: initJson.error ?? "Failed to initialize upload.",
            retryable: initRes.status >= 500,
          });
          return "failed";
        }

        if (initJson.duplicate && initJson.existingReceipt) {
          updateItem(item.localId, {
            status: "duplicate",
            progress: 0,
            duplicateMatch: initJson.existingReceipt,
            errorMessage: `Matches existing receipt "${initJson.existingReceipt.originalFilename}".`,
          });
          return "duplicate";
        }

        if (
          !initJson.receiptId ||
          !initJson.storagePath ||
          !initJson.signedUrl
        ) {
          updateItem(item.localId, {
            status: "failed",
            errorMessage: "Incomplete upload authorization from server.",
            retryable: true,
          });
          return "failed";
        }

        storagePathToClean = initJson.storagePath;

        // 2. Direct upload to private Supabase Storage with byte-level progress
        await uploadFileToSignedUrl({
          signedUrl: initJson.signedUrl,
          file: item.file,
          signal: controller.signal,
          onProgress: (pct) => {
            updateItem(item.localId, { progress: pct });
          },
        });

        // 3. Trusted server-side verification & DB record creation
        const completeRes = await fetch("/api/receipts/upload/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            receiptId: initJson.receiptId,
            storagePath: initJson.storagePath,
            originalFilename: item.originalFilename,
            mimeType: item.mimeType,
            fileSize: item.fileSize,
            pageCount: item.pageCount,
            duplicateOf: initJson.duplicateOf ?? null,
          }),
        });

        const completeJson = (await completeRes.json()) as {
          error?: string;
          receipt?: { id: string; status: string };
        };

        if (!completeRes.ok || !completeJson.receipt) {
          await fetch("/api/receipts/upload/abort", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ storagePath: initJson.storagePath }),
          }).catch(() => {});

          updateItem(item.localId, {
            status: "failed",
            errorMessage:
              completeJson.error ?? "Upload verification failed on server.",
            retryable: completeRes.status >= 500,
          });
          return "failed";
        }

        updateItem(item.localId, {
          status: "uploaded",
          progress: 100,
          receiptId: completeJson.receipt.id,
          errorMessage: null,
        });
        return "uploaded";
      } catch (err) {
        if (
          (err instanceof UploadTransportError && err.cancelled) ||
          controller.signal.aborted
        ) {
          if (storagePathToClean) {
            await fetch("/api/receipts/upload/abort", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ storagePath: storagePathToClean }),
            }).catch(() => {});
          }
          updateItem(item.localId, {
            status: "cancelled",
            progress: 0,
            errorMessage: "Upload cancelled.",
            retryable: true,
          });
          return "cancelled";
        }

        const retryable =
          err instanceof UploadTransportError ? err.retryable : true;
        const message =
          err instanceof Error ? err.message : "Unexpected upload error.";
        updateItem(item.localId, {
          status: "failed",
          errorMessage: message,
          retryable,
        });
        return "failed";
      } finally {
        abortControllersRef.current.delete(item.localId);
      }
    },
    [updateItem]
  );

  const startUpload = useCallback(async () => {
    const candidates = queue.filter((item) => item.status === "ready");
    if (candidates.length === 0 || isUploadingBatch) return;

    setIsUploadingBatch(true);
    let uploadedCount = 0;
    let failedCount = 0;
    let duplicateCount = 0;

    await runWithBoundedConcurrency(
      candidates,
      UPLOAD_CONFIG.maxConcurrentUploads,
      async (item) => {
        const outcome = await uploadSingleItem(item, false);
        if (outcome === "uploaded") uploadedCount += 1;
        else if (outcome === "duplicate") duplicateCount += 1;
        else if (outcome === "failed") failedCount += 1;
      }
    );

    setIsUploadingBatch(false);

    if (uploadedCount > 0) {
      toast.success(
        `${uploadedCount} ${uploadedCount === 1 ? "receipt" : "receipts"} uploaded successfully.`
      );
      router.refresh();
    }
    if (duplicateCount > 0) {
      toast.warning(
        `${duplicateCount} duplicate ${duplicateCount === 1 ? "receipt" : "receipts"} detected.`
      );
    }
    if (failedCount > 0) {
      toast.error(
        `${failedCount} ${failedCount === 1 ? "receipt" : "receipts"} could not be uploaded.`
      );
    }
  }, [isUploadingBatch, queue, router, uploadSingleItem]);

  const retryItem = useCallback(
    async (localId: string) => {
      const target = queue.find((item) => item.localId === localId);
      if (!target || !target.retryable) return;
      if (target.retryCount >= UPLOAD_CONFIG.maxRetryAttempts) {
        toast.error("Maximum retry attempts reached for this file.");
        return;
      }

      updateItem(localId, { retryCount: target.retryCount + 1 });
      const outcome = await uploadSingleItem(target, false);
      if (outcome === "uploaded") {
        toast.success(`"${target.originalFilename}" uploaded.`);
        router.refresh();
      }
    },
    [queue, router, updateItem, uploadSingleItem]
  );

  const keepDuplicate = useCallback(
    async (localId: string) => {
      const target = queue.find((item) => item.localId === localId);
      if (!target || target.status !== "duplicate") return;

      const outcome = await uploadSingleItem(target, true);
      if (outcome === "uploaded") {
        toast.success(`"${target.originalFilename}" retained as duplicate.`);
        router.refresh();
      }
    },
    [queue, router, uploadSingleItem]
  );

  const cancelItem = useCallback((localId: string) => {
    const controller = abortControllersRef.current.get(localId);
    if (controller) {
      controller.abort();
    }
  }, []);

  const removeItem = useCallback((localId: string) => {
    const controller = abortControllersRef.current.get(localId);
    if (controller) controller.abort();

    setQueue((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.localId !== localId);
    });
  }, []);

  const clearQueue = useCallback(() => {
    abortControllersRef.current.forEach((ctrl) => ctrl.abort());
    abortControllersRef.current.clear();
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
    setQueue([]);
  }, []);

  const summary: UploadBatchSummary = useMemo(() => {
    return queue.reduce<UploadBatchSummary>(
      (acc, item) => {
        acc.total += 1;
        if (item.status === "uploading") acc.uploading += 1;
        else if (item.status === "uploaded") acc.uploaded += 1;
        else if (item.status === "failed") acc.failed += 1;
        else if (item.status === "duplicate") acc.duplicates += 1;
        return acc;
      },
      { total: 0, uploading: 0, uploaded: 0, failed: 0, duplicates: 0 }
    );
  }, [queue]);

  return {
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
  };
}
