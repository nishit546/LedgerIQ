import { CheckCircle2, Circle, AlertTriangle, XCircle } from "lucide-react";
import type { PublicEnums } from "@/lib/supabase/types";

interface ProcessingTimelineProps {
  status: PublicEnums["receipt_status"];
  uploadedAt: string;
  processedAt: string | null;
}

export function ProcessingTimeline({
  status,
  uploadedAt,
  processedAt,
}: ProcessingTimelineProps) {
  const isProcessing = status === "processing" || status === "queued";
  const isExtracted =
    status === "extracted" || status === "needs_review" || status === "verified";
  const isVerified = status === "verified";
  const isFailed = status === "failed";

  const stages = [
    {
      label: "Document uploaded & validated",
      timestamp: uploadedAt.slice(0, 10),
      state: "done" as const,
    },
    {
      label:
        status === "duplicate"
          ? "Flagged as exact duplicate"
          : "Registered in private workspace",
      timestamp: uploadedAt.slice(0, 10),
      state: status === "duplicate" ? ("warning" as const) : ("done" as const),
    },
    {
      label: isFailed
        ? "Extraction failed"
        : isProcessing
          ? "Extracting financial information"
          : isExtracted
            ? "Information extracted"
            : "Ready for AI extraction",
      timestamp: processedAt ? processedAt.slice(0, 10) : null,
      state: isFailed
        ? ("error" as const)
        : isExtracted
          ? ("done" as const)
          : isProcessing
            ? ("active" as const)
            : ("pending" as const),
    },
    {
      label: isVerified
        ? "Expense verified"
        : status === "needs_review"
          ? "Manual review required"
          : "Pending human verification",
      timestamp: null,
      state: isVerified
        ? ("done" as const)
        : status === "needs_review"
          ? ("warning" as const)
          : ("pending" as const),
    },
  ];

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Processing Timeline
      </p>
      <ol className="space-y-2.5">
        {stages.map((stage) => {
          const Icon =
            stage.state === "done"
              ? CheckCircle2
              : stage.state === "error"
                ? XCircle
                : stage.state === "warning"
                  ? AlertTriangle
                  : Circle;

          const iconColor =
            stage.state === "done"
              ? "text-primary"
              : stage.state === "error"
                ? "text-destructive"
                : stage.state === "warning"
                  ? "text-amber-600"
                  : stage.state === "active"
                    ? "text-blue-600"
                    : "text-muted-foreground/50";

          return (
            <li
              key={stage.label}
              className="flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <Icon className={`size-4 shrink-0 ${iconColor}`} aria-hidden="true" />
                <span
                  className={
                    stage.state === "pending"
                      ? "text-muted-foreground"
                      : "font-medium text-foreground"
                  }
                >
                  {stage.label}
                </span>
              </div>
              {stage.timestamp ? (
                <time className="font-mono text-[11px] text-muted-foreground">
                  {stage.timestamp}
                </time>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
