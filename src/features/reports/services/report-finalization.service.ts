import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type { Json } from "@/types/database.types";
import { buildCanonicalReportData } from "./report-calculation.service";
import {
  getOwnerInfo,
  validateAndHydrateExpensesForReport,
} from "./reports.service";
import {
  DEFAULT_REPORT_CONFIG,
  type CanonicalReportData,
  type ReportConfig,
} from "../types/report.types";

export interface FinalizeReportOutcome {
  ok: boolean;
  statusCode: number;
  error?: string;
  details?: unknown;
  canonical?: CanonicalReportData;
}

export async function finalizeReportForUser(
  supabase: TypedSupabaseClient,
  userId: string,
  userEmail: string | null,
  reportId: string,
  options: {
    acknowledgePreviouslyReported?: boolean;
    allowOutOfPeriod?: boolean;
  } = {}
): Promise<FinalizeReportOutcome> {
  const { data: reportRow, error: fetchErr } = await supabase
    .from("reports")
    .select("*")
    .eq("id", reportId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr || !reportRow) {
    return {
      ok: false,
      statusCode: 404,
      error: "Report not found.",
    };
  }

  // Safe idempotent handling for repeated finalization requests
  if (reportRow.status === "finalized" && reportRow.report_snapshot) {
    return {
      ok: true,
      statusCode: 200,
      canonical: reportRow.report_snapshot as unknown as CanonicalReportData,
    };
  }

  if (reportRow.status === "archived") {
    return {
      ok: false,
      statusCode: 409,
      error: "Archived reports cannot be finalized.",
    };
  }

  const { data: itemRows, error: itemsErr } = await supabase
    .from("report_items")
    .select("id, expense_id")
    .eq("report_id", reportId)
    .eq("user_id", userId);

  if (itemsErr) {
    return {
      ok: false,
      statusCode: 500,
      error: "Failed to load report items.",
    };
  }

  const expenseIds = (itemRows ?? []).map((r) => r.expense_id);
  if (expenseIds.length === 0) {
    return {
      ok: false,
      statusCode: 400,
      error: "Cannot finalize a report with no expenses.",
    };
  }

  const [hydration, owner] = await Promise.all([
    validateAndHydrateExpensesForReport(supabase, userId, expenseIds, {
      currency: reportRow.currency,
      periodStart: reportRow.period_start,
      periodEnd: reportRow.period_end,
      excludeReportId: reportRow.id,
    }),
    getOwnerInfo(supabase, userId, userEmail),
  ]);

  if (hydration.ineligible.length > 0) {
    return {
      ok: false,
      statusCode: 422,
      error:
        "One or more selected expenses are no longer eligible for finalization.",
      details: hydration.ineligible,
    };
  }

  const config: ReportConfig = {
    ...DEFAULT_REPORT_CONFIG,
    ...(reportRow.report_config &&
    typeof reportRow.report_config === "object" &&
    !Array.isArray(reportRow.report_config)
      ? (reportRow.report_config as Partial<ReportConfig>)
      : {}),
  };

  const priorWarnings = hydration.warnings.filter(
    (w) => w.code === "PREVIOUSLY_REPORTED"
  );
  if (
    config.reimbursementMode &&
    priorWarnings.length > 0 &&
    !options.acknowledgePreviouslyReported
  ) {
    return {
      ok: false,
      statusCode: 409,
      error:
        "Reimbursement mode requires explicit acknowledgement for expenses already included in finalized reports.",
      details: priorWarnings,
    };
  }

  const periodWarnings = hydration.warnings.filter(
    (w) => w.code === "OUTSIDE_PERIOD"
  );
  if (periodWarnings.length > 0 && !options.allowOutOfPeriod) {
    return {
      ok: false,
      statusCode: 409,
      error:
        "One or more expenses fall outside the configured reporting period. Confirm or adjust the period before finalizing.",
      details: periodWarnings,
    };
  }

  const finalizedAt = new Date().toISOString();
  const canonical = buildCanonicalReportData({
    reportId: reportRow.id,
    reportNumber: reportRow.report_number,
    reportName: reportRow.report_name,
    description: reportRow.description,
    businessName: reportRow.business_name,
    preparedFor: reportRow.prepared_for,
    preparedBy: owner,
    status: "finalized",
    currency: reportRow.currency,
    periodStart: reportRow.period_start,
    periodEnd: reportRow.period_end,
    createdAt: reportRow.created_at,
    finalizedAt,
    config,
    expenses: hydration.snapshots,
    templateVersion: reportRow.template_version,
    snapshotVersion: reportRow.snapshot_version,
  });

  // Freeze per-item snapshots inside report_items while report is still 'draft'
  for (const snap of canonical.expenses) {
    const { error: itemUpdateErr } = await supabase
      .from("report_items")
      .update({
        expense_snapshot: snap as unknown as Json,
        amount: snap.totalAmount,
      })
      .eq("report_id", reportRow.id)
      .eq("expense_id", snap.expenseId)
      .eq("user_id", userId);

    if (itemUpdateErr) {
      return {
        ok: false,
        statusCode: 500,
        error: "Failed to persist immutable expense item snapshots.",
      };
    }
  }

  // Atomically transition draft -> finalized with immutable snapshot & totals
  const { data: finalizedRow, error: finalizeErr } = await supabase
    .from("reports")
    .update({
      status: "finalized",
      total_amount: canonical.totals.netExpenseAmount,
      total_tax: canonical.totals.knownTaxAmount,
      expense_count: canonical.totals.expenseCount,
      report_snapshot: canonical as unknown as Json,
      finalized_at: finalizedAt,
      generated_at: finalizedAt,
    })
    .eq("id", reportRow.id)
    .eq("user_id", userId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();

  if (finalizeErr || !finalizedRow) {
    return {
      ok: false,
      statusCode: 409,
      error:
        finalizeErr?.message ||
        "Report could not be finalized due to a concurrent update.",
    };
  }

  await supabase.rpc("log_user_activity", {
    p_entity_type: "report",
    p_entity_id: reportRow.id,
    p_action: "report_finalized",
    p_metadata: {
      report_number: reportRow.report_number,
      expense_count: canonical.totals.expenseCount,
      net_amount: canonical.totals.netExpenseAmount,
      currency: canonical.currency,
    },
  });

  return {
    ok: true,
    statusCode: 200,
    canonical,
  };
}
