import type { PublicEnums, TypedSupabaseClient } from "@/lib/supabase/types";

export interface ReportListItem {
  id: string;
  report_name: string;
  report_number: string;
  period_start: string | null;
  period_end: string | null;
  currency: string;
  total_amount: number;
  expense_count: number;
  status: PublicEnums["report_status"];
  generated_at: string | null;
  created_at: string;
}

export interface ListReportsOptions {
  limit?: number;
  offset?: number;
}

export async function listReportsPage(
  supabase: TypedSupabaseClient,
  options: ListReportsOptions = {}
): Promise<ReportListItem[]> {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);

  const { data, error } = await supabase
    .from("reports")
    .select(
      "id, report_name, report_number, period_start, period_end, currency, total_amount, expense_count, status, generated_at, created_at"
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw new Error(`Failed to fetch reports: ${error.message}`);
  }

  return data ?? [];
}
