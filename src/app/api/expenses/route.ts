import { NextResponse, type NextRequest } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { manualExpenseCreateSchema } from "@/features/expenses/schemas/expense.schema";
import { normalizeMerchantName } from "@/features/expenses/utils/merchant-normalization";
import { validateExpenseForVerification } from "@/features/expenses/utils/verification-validation";
import { evaluateDuplicateCandidatesForExpense } from "@/features/expenses/services/duplicate-detection.service";

export async function GET(request: NextRequest) {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database service is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParams.get("pageSize") ?? "15", 10) || 15)
  );
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from("expenses")
    .select(
      "id, receipt_id, category_id, merchant_name, receipt_number, transaction_date, currency, total_amount, payment_method, status, revision, source, categories(name, color)",
      { count: "exact" }
    )
    .eq("user_id", user.id)
    .order("transaction_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + pageSize - 1);

  const status = searchParams.get("status");
  if (status && ["draft", "needs_review", "verified", "rejected"].includes(status)) {
    query = query.eq("status", status as "draft" | "needs_review" | "verified" | "rejected");
  }

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load expenses." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { expenses: data ?? [], total: count ?? 0, page, pageSize },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database service is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = manualExpenseCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid expense data." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  let status: "draft" | "verified" = "draft";
  let verifiedAt: string | null = null;

  if (input.verifyImmediately) {
    const check = validateExpenseForVerification({
      merchant_name: input.merchant_name ?? null,
      transaction_date: input.transaction_date ?? null,
      currency: input.currency,
      subtotal: input.subtotal ?? null,
      tax_amount: input.tax_amount ?? null,
      discount_amount: input.discount_amount ?? null,
      total_amount: input.total_amount ?? null,
    });
    if (!check.canVerify) {
      return NextResponse.json(
        {
          error:
            check.blockingErrors[0]?.message ??
            "Missing required fields for immediate verification.",
        },
        { status: 400 }
      );
    }
    status = "verified";
    verifiedAt = new Date().toISOString();
  }

  const { data: created, error: insertErr } = await supabase
    .from("expenses")
    .insert({
      user_id: user.id,
      receipt_id: input.receipt_id ?? null,
      category_id: input.category_id ?? null,
      merchant_name: input.merchant_name ?? null,
      normalized_merchant: normalizeMerchantName(input.merchant_name),
      merchant_address: input.merchant_address ?? null,
      receipt_number: input.receipt_number ?? null,
      transaction_date: input.transaction_date ?? null,
      description: input.description ?? null,
      currency: input.currency,
      subtotal: input.subtotal ?? null,
      tax_amount: input.tax_amount ?? null,
      discount_amount: input.discount_amount ?? null,
      total_amount: input.total_amount ?? null,
      payment_method: input.payment_method ?? null,
      notes: input.notes ?? null,
      status,
      verified_at: verifiedAt,
      source: "manual",
      extraction_method: "manual",
    })
    .select("id, status, revision")
    .single();

  if (insertErr || !created) {
    return NextResponse.json(
      { error: "Unable to create expense record." },
      { status: 500 }
    );
  }

  await Promise.all([
    supabase.from("expense_revisions").insert({
      user_id: user.id,
      expense_id: created.id,
      revision: created.revision,
      action: "created",
      changes: { source: "manual", status: created.status },
    }),
    supabase.rpc("log_user_activity", {
      p_entity_type: "expense",
      p_entity_id: created.id,
      p_action: status === "verified" ? "expense_verified" : "expense_created",
      p_metadata: { source: "manual" },
    }),
    evaluateDuplicateCandidatesForExpense(supabase, user.id, created.id),
  ]);

  return NextResponse.json({ expense: created }, { status: 201 });
}
