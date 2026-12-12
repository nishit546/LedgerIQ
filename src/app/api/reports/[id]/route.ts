import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import { updateReportSchema } from "@/features/reports/schemas/report.schema";
import { DEFAULT_REPORT_CONFIG } from "@/features/reports/types/report.types";
import { buildCanonicalReportData } from "@/features/reports/services/report-calculation.service";
import {
  getCanonicalReportForUser,
  getOwnerInfo,
  validateAndHydrateExpensesForReport,
} from "@/features/reports/services/reports.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loaded = await getCanonicalReportForUser(
    supabase,
    user.id,
    user.email ?? null,
    id
  );
  if (!loaded) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  return NextResponse.json(loaded);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 }
    );
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("reports")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  if (existing.status !== "draft") {
    return NextResponse.json(
      {
        error:
          "Finalized or archived reports are immutable. Duplicate the report as a new draft to make changes.",
      },
      { status: 409 }
    );
  }

  const input = parsed.data;
  const nextCurrency = (input.currency ?? existing.currency).toUpperCase();
  const nextPeriodStart =
    input.period_start !== undefined ? input.period_start : existing.period_start;
  const nextPeriodEnd =
    input.period_end !== undefined ? input.period_end : existing.period_end;

  if (nextPeriodStart && nextPeriodEnd && nextPeriodEnd < nextPeriodStart) {
    return NextResponse.json(
      { error: "End date must be on or after start date." },
      { status: 400 }
    );
  }

  let expenseIds = input.expense_ids;
  if (!expenseIds) {
    const { data: curItems } = await supabase
      .from("report_items")
      .select("expense_id")
      .eq("report_id", id)
      .eq("user_id", user.id);
    expenseIds = (curItems ?? []).map((r) => r.expense_id);
  }

  const [hydration, owner] = await Promise.all([
    validateAndHydrateExpensesForReport(supabase, user.id, expenseIds, {
      currency: nextCurrency,
      periodStart: nextPeriodStart,
      periodEnd: nextPeriodEnd,
      excludeReportId: id,
    }),
    getOwnerInfo(supabase, user.id, user.email ?? null),
  ]);

  if (hydration.ineligible.length > 0) {
    return NextResponse.json(
      {
        error:
          hydration.ineligible[0]?.reason ??
          "One or more selected expenses are not eligible.",
        ineligible: hydration.ineligible,
      },
      { status: 422 }
    );
  }

  const nextConfig = {
    ...DEFAULT_REPORT_CONFIG,
    ...(existing.report_config &&
    typeof existing.report_config === "object" &&
    !Array.isArray(existing.report_config)
      ? (existing.report_config as Record<string, unknown>)
      : {}),
    ...(input.config ?? {}),
  };

  const canonical = buildCanonicalReportData({
    reportId: existing.id,
    reportNumber: existing.report_number,
    reportName: input.report_name ?? existing.report_name,
    description:
      input.description !== undefined ? input.description : existing.description,
    businessName:
      input.business_name !== undefined
        ? input.business_name
        : existing.business_name,
    preparedFor:
      input.prepared_for !== undefined
        ? input.prepared_for
        : existing.prepared_for,
    preparedBy: owner,
    status: "draft",
    currency: nextCurrency,
    periodStart: nextPeriodStart,
    periodEnd: nextPeriodEnd,
    createdAt: existing.created_at,
    finalizedAt: null,
    config: nextConfig,
    expenses: hydration.snapshots,
  });

  // Replace report_items if expense_ids or currency changed
  if (input.expense_ids || input.currency) {
    await supabase
      .from("report_items")
      .delete()
      .eq("report_id", id)
      .eq("user_id", user.id);
  }

  const { error: updateErr } = await supabase
    .from("reports")
    .update({
      report_name: canonical.reportName,
      description: canonical.description,
      business_name: canonical.businessName,
      prepared_for: canonical.preparedFor,
      period_start: canonical.periodStart,
      period_end: canonical.periodEnd,
      currency: nextCurrency,
      total_amount: canonical.totals.netExpenseAmount,
      total_tax: canonical.totals.knownTaxAmount,
      expense_count: canonical.totals.expenseCount,
      report_config: nextConfig as unknown as Json,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "draft");

  if (updateErr) {
    return NextResponse.json(
      { error: "Failed to update draft report." },
      { status: 500 }
    );
  }

  if (input.expense_ids || input.currency) {
    const itemInserts = hydration.snapshots.map((snap) => ({
      user_id: user.id,
      report_id: id,
      expense_id: snap.expenseId,
      expense_snapshot: snap as unknown as Json,
      amount: snap.totalAmount,
      currency: nextCurrency,
    }));
    const { error: insErr } = await supabase
      .from("report_items")
      .insert(itemInserts);
    if (insErr) {
      return NextResponse.json(
        { error: "Failed to update report expense items." },
        { status: 500 }
      );
    }
  }

  await supabase.rpc("log_user_activity", {
    p_entity_type: "report",
    p_entity_id: id,
    p_action: "report_updated",
    p_metadata: {
      report_number: existing.report_number,
      expense_count: canonical.totals.expenseCount,
    },
  });

  return NextResponse.json({
    canonical,
    warnings: hydration.warnings,
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existing } = await supabase
    .from("reports")
    .select("id, status")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  if (existing.status !== "draft") {
    return NextResponse.json(
      { error: "Only draft reports can be deleted. Archive finalized reports instead." },
      { status: 409 }
    );
  }

  const { error: delErr } = await supabase
    .from("reports")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "draft");

  if (delErr) {
    return NextResponse.json(
      { error: "Failed to delete draft report." },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true });
}
