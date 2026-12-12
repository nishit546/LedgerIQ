"use client";

import { useState } from "react";
import {
  Copy,
  Download,
  Eye,
  FileText,
  MoreHorizontal,
  Receipt,
  Trash2,
} from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import { TablePagination } from "@/components/shared/table-pagination";
import type { ReceiptRecord } from "@/features/receipts/services/receipt.service";
import {
  formatFileSize,
  formatMimeLabel,
} from "@/features/receipts/utils/file-format";

function mapReceiptBadge(status: string): { badge: ExpenseStatus; label: string } {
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
    case "queued":
      return { badge: "pending", label: "Queued" };
    default:
      return { badge: "pending", label: "Uploaded" };
  }
}

interface ReceiptTableProps {
  receipts: ReceiptRecord[];
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  hasActiveFilters: boolean;
  searchParams: Record<string, string | undefined>;
  onPreview: (receipt: ReceiptRecord) => void;
  onViewDuplicate: (duplicateOfId: string) => void;
  onDeleteRequest: (receiptIds: string[]) => void;
}

export function ReceiptTable({
  receipts,
  page,
  pageSize,
  hasNextPage,
  hasActiveFilters,
  searchParams,
  onPreview,
  onViewDuplicate,
  onDeleteRequest,
}: ReceiptTableProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const allOnPageSelected =
    receipts.length > 0 && receipts.every((r) => selectedIds.includes(r.id));

  function toggleSelectAll() {
    if (allOnPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(receipts.map((r) => r.id));
    }
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleDownload(receiptId: string) {
    try {
      const res = await fetch(`/api/receipts/${receiptId}/preview?download=true`);
      const json = (await res.json()) as { signedUrl?: string };
      if (json.signedUrl) {
        window.open(json.signedUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      // Ignore download errors
    }
  }

  if (receipts.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title={hasActiveFilters ? "No matching receipts" : "No receipts uploaded yet"}
        description={
          hasActiveFilters
            ? "No receipts match your current search or filter criteria."
            : "Upload JPEG, PNG, WebP, or PDF receipts above to get started."
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {selectedIds.length > 0 ? (
        <div className="flex items-center justify-between rounded-lg border border-border bg-accent/60 px-4 py-2.5 text-xs">
          <span className="font-medium text-foreground tabular-nums">
            {selectedIds.length} {selectedIds.length === 1 ? "receipt" : "receipts"} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setSelectedIds([])}
            >
              Deselect
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="xs"
              onClick={() => onDeleteRequest(selectedIds)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Delete selected
            </Button>
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all receipts on this page"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAll}
                    className="size-3.5 rounded border-border accent-primary"
                  />
                </th>
                <th className="px-3 py-3 font-medium">Filename</th>
                <th className="px-3 py-3 font-medium">Type</th>
                <th className="px-3 py-3 text-right font-medium">Size</th>
                <th className="px-3 py-3 text-right font-medium">Pages</th>
                <th className="px-3 py-3 font-medium">Uploaded</th>
                <th className="px-3 py-3 text-right font-medium">Status</th>
                <th className="w-14 px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {receipts.map((item) => {
                const badge = mapReceiptBadge(item.status);
                const checked = selectedIds.includes(item.id);
                return (
                  <tr
                    key={item.id}
                    className={checked ? "bg-accent/30" : "hover:bg-muted/20"}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.original_filename}`}
                        checked={checked}
                        onChange={() => toggleRow(item.id)}
                        className="size-3.5 rounded border-border accent-primary"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => onPreview(item)}
                        className="flex items-center gap-2 text-left font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:underline"
                      >
                        <FileText
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="max-w-[240px] truncate">
                          {item.original_filename}
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-3 font-mono text-muted-foreground">
                      {formatMimeLabel(item.mime_type)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-muted-foreground tabular-nums">
                      {formatFileSize(item.file_size)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-muted-foreground tabular-nums">
                      {item.page_count ?? "—"}
                    </td>
                    <td className="px-3 py-3 font-mono text-muted-foreground">
                      {item.uploaded_at.slice(0, 10)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <StatusBadge
                        status={badge.badge}
                        labelOverride={badge.label}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Actions for ${item.original_filename}`}
                          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => onPreview(item)}
                            className="cursor-pointer gap-2 text-xs"
                          >
                            <Eye className="size-3.5" aria-hidden="true" />
                            View receipt
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDownload(item.id)}
                            className="cursor-pointer gap-2 text-xs"
                          >
                            <Download className="size-3.5" aria-hidden="true" />
                            Download original
                          </DropdownMenuItem>
                          {item.duplicate_of ? (
                            <DropdownMenuItem
                              onClick={() => onViewDuplicate(item.duplicate_of!)}
                              className="cursor-pointer gap-2 text-xs"
                            >
                              <Copy className="size-3.5" aria-hidden="true" />
                              View original duplicate
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => onDeleteRequest([item.id])}
                            className="cursor-pointer gap-2 text-xs text-destructive focus:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            Delete receipt
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <TablePagination
          basePath={APP_CONFIG.routes.receipts}
          page={page}
          pageSize={pageSize}
          hasNextPage={hasNextPage}
          searchParams={searchParams}
        />
      </div>
    </div>
  );
}
