"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud } from "lucide-react";
import { UPLOAD_CONFIG } from "@/constants/upload-config";
import { cn } from "@/lib/utils";

interface ReceiptUploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
}

export function ReceiptUploadZone({
  onFilesSelected,
  disabled = false,
}: ReceiptUploadZoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        onFilesSelected(acceptedFiles);
      }
    },
    [onFilesSelected]
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    disabled,
    multiple: true,
    maxFiles: UPLOAD_CONFIG.maxFilesPerBatch,
    noClick: false,
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
      "application/pdf": [".pdf"],
    },
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isDragActive
          ? "border-primary bg-accent/50"
          : "border-border bg-card hover:border-slate-300 hover:bg-muted/30",
        disabled && "cursor-not-allowed opacity-60"
      )}
    >
      <input {...getInputProps()} aria-label="Select receipt files to upload" />
      <span className="flex size-11 items-center justify-center rounded-lg bg-accent text-primary">
        <UploadCloud className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-3 text-sm font-semibold text-foreground">
        {isDragActive ? "Release to add receipts" : "Drop your receipts here"}
      </h2>
      <p className="mt-1 max-w-md text-xs text-muted-foreground">
        Upload images or PDF documents to start organizing your expenses.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted-foreground">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            open();
          }}
          disabled={disabled}
          className="rounded-md border border-border bg-background px-3 py-1.5 font-medium text-foreground transition-colors hover:bg-muted"
        >
          Browse files
        </button>
        <span>
          JPG, PNG, WebP, PDF · Max 10 MB/file · Up to{" "}
          {UPLOAD_CONFIG.maxFilesPerBatch} files
        </span>
      </div>
    </div>
  );
}
