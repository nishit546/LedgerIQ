import { NextRequest, NextResponse } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import { createReportSchema } from "@/features/reports/schemas/report.schema";
import { DEFAULT_REPORT_CONFIG } from "@/features/reports/types/report.types";
import { buildCanonicalReportData } from "@/features/reports/services/report-calculation.service";
import {
  generateUniqueReportNumber,
  getOwnerInfo,
  validateAndHydrateExpensesForReport,
} from "@/features/reports/services/reports.service";

export async function GET(req: NextRequest) {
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

  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(sp.get("pageSize") ?? "15", 10) || 15)
  );
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from("reports")
    .select(
      "id, report_name, report_number, period_start, period_end, currency, total_amount, total_tax, expense_count, status, pdf_status, excel_status, csv_status, finalized_at, created_at",
      { count: "exact" }
    )
    .eq("user_id", user.id);

  const status = sp.get("status");
  if (status === "draft" || status === "finalized" || status === "archived") {
    query = query.eq("status", status);
  }

  const currency = sp.get("currency")?.trim().toUpperCase();
  if (currency && /^[A-Z]{3}$/.test(currency)) {
    query = query.eq("currency", currency);
  }

  const q = sp.get("q")?.trim();
  if (q) {
    const escaped = q.replace(/[%_,()]/g, "");
    if (escaped) {
      query = query.or(
        `report_name.ilike.%${escaped}%,report_number.ilike.%${escaped}%`
      );
    }
  }

  const sort = sp.get("sort");
  if (sort === "amount_desc") {
    query = query.order("total_amount", { ascending: false });
  } else if (sort === "amount_asc") {
    query = query.order("total_amount", { ascending: true });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const { data, count, error } = await query.range(
    offset,
    offset + pageSize - 1
  );

  if (error) {
    return NextResponse.json(
      { error: "Failed to load reports." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    reports: data ?? [],
    total: count ?? 0,
    page,
    pageSize,
  });
}

export async function POST(req: NextRequest) {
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
  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid report payload.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const currency = input.currency.toUpperCase();
  const config = { ...DEFAULT_REPORT_CONFIG, ...(input.config ?? {}) };

  const [hydration, owner, reportNumber] = await Promise.all([
    validateAndHydrateExpensesForReport(supabase, user.id, input.expense_ids, {
      currency,
      periodStart: input.period_start ?? null,
      periodEnd: input.period_end ?? null,
    }),
    getOwnerInfo(supabase, user.id, user.email ?? null),
    generateUniqueReportNumber(supabase),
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

  if (hydration.snapshots.length === 0) {
    return NextResponse.json(
      { error: "No eligible verified expenses selected." },
      { status: 400 }
    );
  }

  const draftSummary = buildCanonicalReportData({
    reportId: "pending",
    reportNumber,
    reportName: input.report_name,
    description: input.description ?? null,
    businessName: input.business_name ?? null,
    preparedFor: input.prepared_for ?? null,
    preparedBy: owner,
    status: "draft",
    currency,
    periodStart: input.period_start ?? null,
    periodEnd: input.period_end ?? null,
    createdAt: new Date().toISOString(),
    finalizedAt: null,
    config,
    expenses: hydration.snapshots,
  });

  const { data: created, error: createErr } = await supabase
    .from("reports")
    .insert({
      user_id: user.id,
      report_name: input.report_name,
      report_number: reportNumber,
      description: input.description ?? null,
      business_name: input.business_name ?? null,
      prepared_for: input.prepared_for ?? null,
      period_start: input.period_start ?? null,
      period_end: input.period_end ?? null,
      currency,
      total_amount: draftSummary.totals.netExpenseAmount,
      total_tax: draftSummary.totals.knownTaxAmount,
      expense_count: draftSummary.totals.expenseCount,
      status: "draft",
      report_config: config as unknown as Json,
    })
    .select("id, report_number, status")
    .single();

  if (createErr || !created) {
    return NextResponse.json(
      { error: "Failed to create draft report." },
      { status: 500 }
    );
  }

  const itemInserts = hydration.snapshots.map((snap) => ({
    user_id: user.id,
    report_id: created.id,
    expense_id: snap.expenseId,
    expense_snapshot: snap as unknown as Json,
    amount: snap.totalAmount,
    currency,
  }));

  const { error: itemsErr } = await supabase
    .from("report_items")
    .insert(itemInserts);

  if (itemsErr) {
    await supabase
      .from("reports")
      .delete()
      .eq("id", created.id)
      .eq("user_id", user.id);

    return NextResponse.json(
      { error: "Failed to attach expenses to draft report." },
      { status: 500 }
    );
  }

  await supabase.rpc("log_user_activity", {
    p_entity_type: "report",
    p_entity_id: created.id,
    p_action: "report_created",
    p_metadata: {
      report_number: created.report_number,
      expense_count: draftSummary.totals.expenseCount,
      currency,
    },
  });

  return NextResponse.json(
    {
      report: created,
      warnings: hydration.warnings,
    },
    { status: 201 }
  );
}
