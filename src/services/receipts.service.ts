import type { PublicEnums, TypedSupabaseClient } from "@/lib/supabase/types";

export interface ReceiptListItem {
  id: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  status: PublicEnums["receipt_status"];
  duplicate_of: string | null;
  uploaded_at: string;
  processed_at: string | null;
}

export interface ListReceiptsOptions {
  limit?: number;
  offset?: number;
  status?: PublicEnums["receipt_status"];
}

/**
 * Lists paginated receipt summaries without fetching `raw_ocr_text` or large
 * JSONB extraction payloads.
 */
export async function listReceiptsPage(
  supabase: TypedSupabaseClient,
  options: ListReceiptsOptions = {}
): Promise<ReceiptListItem[]> {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);

  let query = supabase
    .from("receipts")
    .select(
      "id, original_filename, mime_type, file_size, status, duplicate_of, uploaded_at, processed_at"
    )
    .order("uploaded_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (options.status) {
    query = query.eq("status", options.status);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch receipts: ${error.message}`);
  }

  return data ?? [];
}
