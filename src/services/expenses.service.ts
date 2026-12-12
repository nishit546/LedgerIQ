import type { PublicEnums, TypedSupabaseClient } from "@/lib/supabase/types";

export interface ExpenseListItem {
  id: string;
  receipt_id: string | null;
  category_id: string | null;
  merchant_name: string | null;
  transaction_date: string | null;
  currency: string | null;
  total_amount: number | null;
  status: PublicEnums["expense_status"];
  verified_at: string | null;
  created_at: string;
}

export interface ListExpensesOptions {
  limit?: number;
  offset?: number;
  status?: PublicEnums["expense_status"];
  categoryId?: string;
}

/**
 * Lists paginated expense summaries with indexed filters while avoiding
 * large JSONB metadata payloads.
 */
export async function listExpensesPage(
  supabase: TypedSupabaseClient,
  options: ListExpensesOptions = {}
): Promise<ExpenseListItem[]> {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);

  let query = supabase
    .from("expenses")
    .select(
      "id, receipt_id, category_id, merchant_name, transaction_date, currency, total_amount, status, verified_at, created_at"
    )
    .order("transaction_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (options.status) {
    query = query.eq("status", options.status);
  }

  if (options.categoryId) {
    query = query.eq("category_id", options.categoryId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch expenses: ${error.message}`);
  }

  return data ?? [];
}
