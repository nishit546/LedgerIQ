"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ReportStatus } from "../types/report.types";
import type {
  ExpenseEligibilityIssue,
  ExpenseEligibilityWarning,
} from "../services/reports.service";

interface ReportDetailActionsProps {
  reportId: string;
  reportNumber: string;
  status: ReportStatus;
  pdfStatus: string;
  excelStatus: string;
  csvStatus: string;
  warnings: ExpenseEligibilityWarning[];
  ineligible: ExpenseEligibilityIssue[];
}

export function ReportDetailActions({
  reportId,
  reportNumber,
  status,
  pdfStatus,
  excelStatus,
  csvStatus,
  warnings,
  ineligible,
}: ReportDetailActionsProps) {
  const router = useRouter();
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showFinalizeDialog, setShowFinalizeDialog] = useState(false);
  const [ackPrior, setAckPrior] = useState(false);

  const hasPriorWarnings = warnings.some(
    (w) => w.code === "PREVIOUSLY_REPORTED"
  );
  const hasPeriodWarnings = warnings.some((w) => w.code === "OUTSIDE_PERIOD");

  async function handleFinalize() {
    if (busyAction) return;
    setBusyAction("finalize");
    try {
      const res = await fetch(`/api/reports/${reportId}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acknowledgePreviouslyReported: ackPrior || !hasPriorWarnings,
          allowOutOfPeriod: true,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || "Could not finalize report.");
        return;
      }
      setShowFinalizeDialog(false);
      toast.success(`Report ${reportNumber} finalized with immutable snapshot.`);
      router.refresh();
    } catch {
      toast.error("Network error while finalizing report.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDownload(format: "pdf" | "excel" | "csv") {
    if (busyAction) return;
    setBusyAction(`dl-${format}`);
    try {
      const res = await fetch(`/api/reports/${reportId}/download/${format}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Failed to download ${format.toUpperCase()}.`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext = format === "excel" ? "xlsx" : format;
      a.download = `LedgerIQ_Expense_Report_${reportNumber}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} downloaded.`);
      router.refresh();
    } catch {
      toast.error(`Error downloading ${format.toUpperCase()}.`);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRegenerate(format: "pdf" | "excel" | "csv") {
    if (busyAction) return;
    setBusyAction(`gen-${format}`);
    try {
      const res = await fetch(`/api/reports/${reportId}/exports/${format}`, {
        method: "POST",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || `Failed to regenerate ${format.toUpperCase()}.`);
        return;
      }
      toast.success(
        `${format.toUpperCase()} generated (${Math.round((body.byteLength ?? 0) / 1024)} KB).`
      );
      router.refresh();
    } catch {
      toast.error("Network error regenerating export.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleLifecycle(
    endpoint: "archive" | "restore" | "duplicate"
  ) {
    if (busyAction) return;
    setBusyAction(endpoint);
    try {
      const res = await fetch(`/api/reports/${reportId}/${endpoint}`, {
        method: "POST",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || `Failed to ${endpoint} report.`);
        return;
      }
      if (endpoint === "duplicate" && body.report?.id) {
        toast.success(`Duplicated as ${body.report.report_number}.`);
        router.push(`/reports/${body.report.id}`);
        return;
      }
      toast.success(
        endpoint === "archive"
          ? "Report archived."
          : "Report restored to finalized."
      );
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteDraft() {
    if (busyAction) return;
    setBusyAction("delete");
    try {
      const res = await fetch(`/api/reports/${reportId}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body.error || "Could not delete draft.");
        return;
      }
      toast.success("Draft report deleted.");
      router.push("/reports");
    } catch {
      toast.error("Network error while deleting draft.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {status === "draft" ? (
          <>
            <Link
              href={`/reports/${reportId}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Edit3 className="mr-1.5 h-3.5 w-3.5" />
              Edit Draft
            </Link>
            <Button
              size="sm"
              onClick={() => setShowFinalizeDialog(true)}
              disabled={Boolean(busyAction) || ineligible.length > 0}
            >
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              Finalize Report
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownload("pdf")}
              disabled={Boolean(busyAction)}
            >
              {busyAction === "dl-pdf" ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-3.5 w-3.5" />
              )}
              Preview PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={handleDeleteDraft}
              disabled={Boolean(busyAction)}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete Draft
            </Button>
          </>
        ) : (
          <>
            <Button
              size="sm"
              onClick={() => handleDownload("pdf")}
              disabled={Boolean(busyAction)}
            >
              {busyAction === "dl-pdf" ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="mr-1.5 h-3.5 w-3.5" />
              )}
              Download PDF
              {pdfStatus === "failed" && " (Retry)"}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownload("excel")}
              disabled={Boolean(busyAction)}
            >
              {busyAction === "dl-excel" ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
              )}
              Download Excel
              {excelStatus === "failed" && " (Retry)"}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownload("csv")}
              disabled={Boolean(busyAction)}
            >
              {busyAction === "dl-csv" ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-3.5 w-3.5" />
              )}
              Download CSV
              {csvStatus === "failed" && " (Retry)"}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleRegenerate("pdf")}
              disabled={Boolean(busyAction)}
              title="Regenerate PDF from immutable snapshot"
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${
                  busyAction === "gen-pdf" ? "animate-spin" : ""
                }`}
              />
              Refresh Exports
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleLifecycle("duplicate")}
              disabled={Boolean(busyAction)}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              Duplicate as Draft
            </Button>

            {status === "finalized" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleLifecycle("archive")}
                disabled={Boolean(busyAction)}
              >
                <Archive className="mr-1.5 h-3.5 w-3.5" />
                Archive
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleLifecycle("restore")}
                disabled={Boolean(busyAction)}
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Restore
              </Button>
            )}
          </>
        )}
      </div>

      {/* Finalize Confirmation Dialog */}
      <Dialog open={showFinalizeDialog} onOpenChange={setShowFinalizeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finalize Expense Report</DialogTitle>
            <DialogDescription>
              Finalizing {reportNumber} creates an immutable financial snapshot.
              Future edits to underlying expenses or categories will not alter
              this report.
            </DialogDescription>
          </DialogHeader>

          {(hasPriorWarnings || hasPeriodWarnings) && (
            <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {warnings.map((w, idx) => (
                <div key={`${w.expenseId}-${idx}`}>• {w.message}</div>
              ))}
              {hasPriorWarnings && (
                <label className="mt-2 flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={ackPrior}
                    onChange={(e) => setAckPrior(e.target.checked)}
                  />
                  Acknowledge inclusion of previously reported expenses
                </label>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowFinalizeDialog(false)}
              disabled={busyAction === "finalize"}
            >
              Cancel
            </Button>
            <Button
              onClick={handleFinalize}
              disabled={
                busyAction === "finalize" || (hasPriorWarnings && !ackPrior)
              }
            >
              {busyAction === "finalize" && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Confirm Finalize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
