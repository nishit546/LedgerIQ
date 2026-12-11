import Link from "next/link";
import { ArrowRight, FileText, Receipt } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import type {
  DashboardReceiptItem,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

function mapReceiptStatusToBadge(
  status: DashboardReceiptItem["status"]
): { badge: ExpenseStatus; label: string } {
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
    case "uploaded":
    default:
      return { badge: "pending", label: "Uploaded" };
  }
}

function formatShortMime(mimeType: string): string {
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType === "image/jpeg") return "JPG";
  if (mimeType === "image/png") return "PNG";
  if (mimeType === "image/webp") return "WEBP";
  return "DOC";
}

export function RecentReceipts({
  receipts,
}: {
  receipts: SafeSectionResult<DashboardReceiptItem[]>;
}) {
  const items = receipts.data ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Recent Receipts
          </h2>
          <p className="text-xs text-muted-foreground">
            Latest uploaded documents
          </p>
        </div>
        <Link
          href={APP_CONFIG.routes.receipts}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          View all receipts
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {receipts.error ? (
        <ErrorState description={receipts.error} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No receipts uploaded yet"
          description="Uploaded receipt images and PDFs will appear here."
          className="py-8"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] text-muted-foreground">
                <th className="pb-2 pr-3 font-medium">Receipt</th>
                <th className="pb-2 pr-3 font-medium">Format</th>
                <th className="pb-2 pr-3 font-medium">Uploaded</th>
                <th className="pb-2 pr-3 text-right font-medium">Amount</th>
                <th className="pb-2 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => {
                const badge = mapReceiptStatusToBadge(item.status);
                return (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <FileText
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="max-w-[180px] truncate font-medium text-foreground">
                          {item.merchantName || item.originalFilename}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-muted-foreground">
                      {formatShortMime(item.mimeType)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-muted-foreground">
                      {item.uploadedAt.slice(0, 10)}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-foreground">
                      {item.amount !== null && item.currency ? (
                        <FinancialAmount
                          amount={item.amount}
                          currency={item.currency}
                        />
                      ) : (
                        <span className="text-muted-foreground">
                          Unavailable
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <StatusBadge
                        status={badge.badge}
                        labelOverride={badge.label}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
