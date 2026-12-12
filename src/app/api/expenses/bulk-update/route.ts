import { NextResponse, type NextRequest } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { bulkUpdateCategorySchema } from "@/features/expenses/schemas/expense.schema";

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

  const parsed = bulkUpdateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid bulk update payload." },
      { status: 400 }
    );
  }

  if (parsed.data.categoryId) {
    const { data: cat } = await supabase
      .from("categories")
      .select("id")
      .eq("id", parsed.data.categoryId)
      .or(`user_id.is.null,user_id.eq.${user.id}`)
      .maybeSingle();

    if (!cat) {
      return NextResponse.json(
        { error: "Selected category is invalid or unauthorized." },
        { status: 403 }
      );
    }
  }

  // Only update non-verified expenses so verified records are not silently altered.
  const { data: updated, error } = await supabase
    .from("expenses")
    .update({ category_id: parsed.data.categoryId })
    .eq("user_id", user.id)
    .neq("status", "verified")
    .in("id", parsed.data.expenseIds)
    .select("id");

  if (error) {
    return NextResponse.json(
      { error: "Failed to update category for selected expenses." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { updatedCount: updated?.length ?? 0 },
    { status: 200 }
  );
}
