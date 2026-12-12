import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import {
  generateUniqueReportNumber,
  validateAndHydrateExpensesForReport,
} from "@/features/reports/services/reports.service";

export async function POST(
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

  const { data: source, error: srcErr } = await supabase
    .from("reports")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (srcErr || !source) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  const { data: srcItems } = await supabase
    .from("report_items")
    .select("expense_id")
    .eq("report_id", source.id)
    .eq("user_id", user.id);

  const rawExpenseIds = (srcItems ?? []).map((i) => i.expense_id);

  const [newNumber, hydration] = await Promise.all([
    generateUniqueReportNumber(supabase),
    validateAndHydrateExpensesForReport(supabase, user.id, rawExpenseIds, {
      currency: source.currency,
      periodStart: source.period_start,
      periodEnd: source.period_end,
    }),
  ]);

  const { data: duplicated, error: createErr } = await supabase
    .from("reports")
    .insert({
      user_id: user.id,
      report_name: `${source.report_name} (Copy)`,
      report_number: newNumber,
      description: source.description,
      business_name: source.business_name,
      prepared_for: source.prepared_for,
      period_start: source.period_start,
      period_end: source.period_end,
      currency: source.currency,
      total_amount: 0,
      total_tax: 0,
      expense_count: 0,
      status: "draft",
      report_config: source.report_config,
      source_report_id: source.id,
    })
    .select("id, report_number")
    .single();

  if (createErr || !duplicated) {
    return NextResponse.json(
      { error: "Failed to duplicate report." },
      { status: 500 }
    );
  }

  if (hydration.snapshots.length > 0) {
    await supabase.from("report_items").insert(
      hydration.snapshots.map((snap) => ({
        user_id: user.id,
        report_id: duplicated.id,
        expense_id: snap.expenseId,
        expense_snapshot: snap as unknown as Json,
        amount: snap.totalAmount,
        currency: source.currency,
      }))
    );
  }

  await supabase.rpc("log_user_activity", {
    p_entity_type: "report",
    p_entity_id: duplicated.id,
    p_action: "report_duplicated",
    p_metadata: {
      source_report_id: source.id,
      source_report_number: source.report_number,
      new_report_number: duplicated.report_number,
      eligible_count: hydration.snapshots.length,
      excluded_count: hydration.ineligible.length,
    },
  });

  return NextResponse.json(
    {
      report: duplicated,
      excludedExpenses: hydration.ineligible,
    },
    { status: 201 }
  );
}
