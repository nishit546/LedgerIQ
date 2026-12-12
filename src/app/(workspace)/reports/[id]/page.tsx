import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AlertTriangle, ArrowLeft, History } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalReportForUser } from "@/features/reports/services/reports.service";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { ReportPreview } from "@/features/reports/components/report-preview";
import { ReportDetailActions } from "@/features/reports/components/report-detail-actions";

export const metadata: Metadata = {
  title: "Expense Report",
  description: "Review, finalize, and export your expense report.",
};

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const user = await requireAuthenticatedUser(
    `${APP_CONFIG.routes.reports}/${id}`
  );
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to view this report."
      />
    );
  }

  const [loaded, activityRes] = await Promise.all([
    getCanonicalReportForUser(supabase, user.id, user.email ?? null, id),
    supabase
      .from("activity_logs")
      .select("id, action, created_at, metadata")
      .eq("user_id", user.id)
      .eq("entity_type", "report")
      .eq("entity_id", id)
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  if (!loaded) {
    notFound();
  }

  const { report, canonical, warnings, ineligible } = loaded;

  return (
    <div className="space-y-6">
      <PageHeader
        title={report.report_name}
        description={`Reference ${report.report_number} · ${canonical.totals.expenseCount} expense(s)`}
        actions={
          <Link
            href={APP_CONFIG.routes.reports}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            All Reports
          </Link>
        }
      />

      <ReportDetailActions
        reportId={report.id}
        reportNumber={report.report_number}
        status={report.status}
        pdfStatus={report.pdf_status}
        excelStatus={report.excel_status}
        csvStatus={report.csv_status}
        warnings={warnings}
        ineligible={ineligible}
      />

      {ineligible.length > 0 && (
        <div className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-xs text-destructive">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Action required before finalization
          </div>
          {ineligible.map((item) => (
            <div key={item.expenseId}>
              • {item.merchantName || item.expenseId}: {item.reason}
            </div>
          ))}
        </div>
      )}

      <ReportPreview report={canonical} />

      {(activityRes.data ?? []).length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <History className="h-4 w-4 text-muted-foreground" />
            Report Activity History
          </div>
          <div className="space-y-2">
            {(activityRes.data ?? []).map((evt) => (
              <div
                key={evt.id}
                className="flex items-center justify-between border-b border-border/60 pb-2 text-xs last:border-0 last:pb-0"
              >
                <span className="font-medium capitalize">
                  {evt.action.replace(/_/g, " ")}
                </span>
                <span className="text-muted-foreground">
                  {new Date(evt.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
