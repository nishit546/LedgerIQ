import { NextResponse, type NextRequest } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { bulkVerifySchema } from "@/features/expenses/schemas/expense.schema";
import { verifyExpenseForUser } from "@/features/expenses/services/verification.service";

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

  const parsed = bulkVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Select at least one expense and confirm review." },
      { status: 400 }
    );
  }

  const { data: rows } = await supabase
    .from("expenses")
    .select("id, revision")
    .eq("user_id", user.id)
    .in("id", parsed.data.expenseIds);

  const revisionMap = new Map((rows ?? []).map((r) => [r.id, r.revision]));
  const verifiedIds: string[] = [];
  const failed: Array<{ id: string; reason: string }> = [];

  for (const id of parsed.data.expenseIds) {
    const rev = revisionMap.get(id);
    if (!rev) {
      failed.push({ id, reason: "Expense not found." });
      continue;
    }

    const res = await verifyExpenseForUser({
      supabase,
      userId: user.id,
      expenseId: id,
      expectedRevision: rev,
    });

    if (res.ok) {
      verifiedIds.push(id);
    } else {
      failed.push({
        id,
        reason: res.error ?? "Failed verification requirements.",
      });
    }
  }

  return NextResponse.json(
    {
      verifiedCount: verifiedIds.length,
      failedCount: failed.length,
      verifiedIds,
      failed,
    },
    { status: 200 }
  );
}
