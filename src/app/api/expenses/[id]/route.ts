import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { expensePatchSchema } from "@/features/expenses/schemas/expense.schema";
import { updateExpenseWithRevision } from "@/features/expenses/services/verification.service";
import { getDuplicateCandidatesForExpense } from "@/features/expenses/services/duplicate-detection.service";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid expense ID." }, { status: 400 });
  }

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

  const [expenseRes, itemsRes, revisionsRes, duplicates] = await Promise.all([
    supabase
      .from("expenses")
      .select("*, categories(id, name, color)")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("expense_items")
      .select("*")
      .eq("expense_id", id)
      .eq("user_id", user.id)
      .order("position", { ascending: true }),
    supabase
      .from("expense_revisions")
      .select("id, revision, action, changes, created_at")
      .eq("expense_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(15),
    getDuplicateCandidatesForExpense(supabase, user.id, id),
  ]);

  if (!expenseRes.data) {
    return NextResponse.json({ error: "Expense not found." }, { status: 404 });
  }

  return NextResponse.json(
    {
      expense: expenseRes.data,
      lineItems: itemsRes.data ?? [],
      revisions: revisionsRes.data ?? [],
      duplicates,
    },
    { status: 200 }
  );
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid expense ID." }, { status: 400 });
  }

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

  const parsed = expensePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid expense update." },
      { status: 400 }
    );
  }

  const { expectedRevision, confirmVerifiedEdit, ...patch } = parsed.data;
  const result = await updateExpenseWithRevision({
    supabase,
    userId: user.id,
    expenseId: id,
    expectedRevision,
    confirmVerifiedEdit,
    patch,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status ?? 400 }
    );
  }

  return NextResponse.json({ expense: result.data }, { status: 200 });
}
