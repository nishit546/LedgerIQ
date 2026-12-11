import Link from "next/link";
import { APP_CONFIG } from "@/constants/app";
import { ErrorState } from "@/components/shared/error-state";
import type {
  ReceiptStatusCounts,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

const STATUS_ROWS = [
  { key: "uploaded", label: "Uploaded", tone: "bg-slate-400" },
  { key: "queued", label: "Queued", tone: "bg-slate-400" },
  { key: "processing", label: "Processing", tone: "bg-blue-500" },
  { key: "extracted", label: "Extracted", tone: "bg-emerald-500" },
  { key: "needs_review", label: "Needs review", tone: "bg-amber-500" },
  { key: "verified", label: "Verified", tone: "bg-emerald-600" },
  { key: "failed", label: "Failed", tone: "bg-red-600" },
  { key: "duplicate", label: "Duplicate", tone: "bg-red-500" },
] as const;

interface ReceiptStatusSummaryProps {
  counts: SafeSectionResult<ReceiptStatusCounts>;
}

export function ReceiptStatusSummary({ counts }: ReceiptStatusSummaryProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Receipt Processing Overview
          </h2>
          <p className="text-xs text-muted-foreground">
            Current status distribution across your receipts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <Link
            href={APP_CONFIG.routes.receipts}
            className="text-primary hover:underline"
          >
            View all
          </Link>
          <Link
            href={`${APP_CONFIG.routes.receipts}?status=needs_review`}
            className="text-muted-foreground hover:text-foreground"
          >
            Review flagged
          </Link>
          <Link
            href={`${APP_CONFIG.routes.receipts}?status=failed`}
            className="text-muted-foreground hover:text-foreground"
          >
            View failed
          </Link>
        </div>
      </div>

      {counts.error || !counts.data ? (
        <ErrorState
          description={counts.error ?? "Receipt status summary unavailable."}
        />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {STATUS_ROWS.map((row) => (
            <Link
              key={row.key}
              href={`${APP_CONFIG.routes.receipts}?status=${row.key}`}
              className="rounded-lg border border-border bg-background p-3 transition-colors hover:border-slate-300 hover:bg-muted/40"
            >
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${row.tone}`}
                />
                <span className="truncate text-[11px] font-medium text-muted-foreground">
                  {row.label}
                </span>
              </div>
              <p className="mt-1.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                {counts.data![row.key]}
              </p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
