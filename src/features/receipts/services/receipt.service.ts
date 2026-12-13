import "server-only";

import type { PublicEnums, TypedSupabaseClient } from "@/lib/supabase/types";

export interface ReceiptRecord {
  id: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  file_hash: string | null;
  page_count: number | null;
  status: PublicEnums["receipt_status"];
  duplicate_of: string | null;
  uploaded_at: string;
  processed_at: string | null;
}

export interface ReceiptDetailRecord extends ReceiptRecord {
  storage_path: string;
}

export async function findDuplicateReceiptByHash(
  supabase: TypedSupabaseClient,
  userId: string,
  fileHash: string
): Promise<{
  id: string;
  original_filename: string;
  uploaded_at: string;
  status: PublicEnums["receipt_status"];
} | null> {
  const { data, error } = await supabase
    .from("receipts")
    .select("id, original_filename, uploaded_at, status")
    .eq("user_id", userId)
    .eq("file_hash", fileHash.toLowerCase())
    .neq("status", "failed")
    .order("uploaded_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error("Failed to check duplicate receipts.");
  }

  return data ?? null;
}

export async function getReceiptByIdForUser(
  supabase: TypedSupabaseClient,
  userId: string,
  receiptId: string
): Promise<ReceiptDetailRecord | null> {
  const { data, error } = await supabase
    .from("receipts")
    .select(
      "id, original_filename, storage_path, mime_type, file_size, file_hash, page_count, status, duplicate_of, uploaded_at, processed_at"
    )
    .eq("id", receiptId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Failed to retrieve receipt record.");
  }

  return data ?? null;
}

export async function checkReceiptDeletionDependencies(
  supabase: TypedSupabaseClient,
  userId: string,
  receiptId: string
): Promise<{
  blocked: boolean;
  reason: string | null;
}> {
  const [receiptRes, activeJobsRes, expRes] = await Promise.all([
    supabase
      .from("receipts")
      .select("status")
      .eq("id", receiptId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("processing_jobs")
      .select("id")
      .eq("receipt_id", receiptId)
      .eq("user_id", userId)
      .in("status", ["pending", "processing"])
      .limit(1),
    supabase
      .from("expenses")
      .select("id, status")
      .eq("user_id", userId)
      .eq("receipt_id", receiptId),
  ]);

  if (receiptRes.data?.status === "processing" || (activeJobsRes.data?.length ?? 0) > 0) {
    return {
      blocked: true,
      reason: "This receipt is currently being processed.",
    };
  }

  if (expRes.error) {
    throw new Error("Failed to check expense dependencies.");
  }

  const linkedExpenses = expRes.data ?? [];
  if (linkedExpenses.length === 0) {
    return { blocked: false, reason: null };
  }

  const expenseIds = linkedExpenses.map((e) => e.id);
  const { data: reportItems, error: rptError } = await supabase
    .from("report_items")
    .select("id, reports!inner(status)")
    .in("expense_id", expenseIds)
    .limit(5);

  if (rptError) {
    throw new Error("Failed to check report dependencies.");
  }

  if (reportItems && reportItems.length > 0) {
    const hasFinalized = reportItems.some((item) => {
      const rel = item.reports as
        | { status?: string }
        | Array<{ status?: string }>
        | null;
      const st = Array.isArray(rel) ? rel[0]?.status : rel?.status;
      return st === "finalized" || st === "archived";
    });
    return {
      blocked: true,
      reason: hasFinalized
        ? "This receipt is included in a finalized report."
        : "This receipt is linked to an expense report and cannot be deleted.",
    };
  }

  const hasVerified = linkedExpenses.some((e) => e.status === "verified");
  if (hasVerified) {
    return {
      blocked: true,
      reason:
        "This receipt is linked to a verified expense and cannot be deleted.",
    };
  }

  return { blocked: false, reason: null };
}
