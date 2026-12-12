import "server-only";

import type { PublicEnums, TypedSupabaseClient } from "@/lib/supabase/types";
import type { Json } from "@/types/database.types";
import { EXTRACTION_CONFIG } from "@/constants/extraction-config";

export interface AcquiredJob {
  acquired: boolean;
  jobId: string | null;
  attemptNumber: number;
  reason: string | null;
}

export async function acquireProcessingJob(
  supabase: TypedSupabaseClient,
  params: {
    receiptId: string;
    processingMethod: string;
    provider: string;
    modelName?: string | null;
  }
): Promise<AcquiredJob> {
  const { data, error } = await supabase.rpc("acquire_processing_job", {
    p_receipt_id: params.receiptId,
    p_processing_method: params.processingMethod,
    p_provider: params.provider,
    p_model_name: params.modelName ?? null,
    p_stale_seconds: EXTRACTION_CONFIG.staleJobTimeoutSeconds,
  });

  if (error || !data || data.length === 0) {
    throw new Error(error?.message ?? "Failed to acquire processing job.");
  }

  const row = data[0];
  return {
    acquired: Boolean(row.acquired),
    jobId: row.job_id,
    attemptNumber: Number(row.attempt_number ?? 0),
    reason: row.reason,
  };
}

export async function completeProcessingJob(
  supabase: TypedSupabaseClient,
  params: {
    jobId: string;
    receiptId: string;
    receiptStatus: PublicEnums["receipt_status"];
    rawOcrText: string | null;
    extractedData: Json;
    extractionMetadata: Json;
    processingTimeMs: number;
    expense: Json;
    lineItems: Json;
  }
): Promise<string> {
  const { data, error } = await supabase.rpc("complete_processing_job", {
    p_job_id: params.jobId,
    p_receipt_id: params.receiptId,
    p_receipt_status: params.receiptStatus,
    p_raw_ocr_text: params.rawOcrText,
    p_extracted_data: params.extractedData,
    p_extraction_metadata: params.extractionMetadata,
    p_processing_time_ms: params.processingTimeMs,
    p_expense: params.expense,
    p_line_items: params.lineItems,
  });

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to persist extraction results.");
  }

  return data;
}

export async function failProcessingJob(
  supabase: TypedSupabaseClient,
  params: {
    jobId: string;
    receiptId: string;
    errorCode: string;
    errorMessage: string;
    processingTimeMs: number;
  }
): Promise<void> {
  await supabase.rpc("fail_processing_job", {
    p_job_id: params.jobId,
    p_receipt_id: params.receiptId,
    p_error_code: params.errorCode,
    p_error_message: params.errorMessage,
    p_processing_time_ms: params.processingTimeMs,
  });
}

export async function getReceiptProcessingHistory(
  supabase: TypedSupabaseClient,
  receiptId: string
) {
  const { data, error } = await supabase
    .from("processing_jobs")
    .select(
      "id, status, processing_method, provider, model_name, attempt_number, progress, processing_time_ms, error_code, error_message, started_at, completed_at, created_at"
    )
    .eq("receipt_id", receiptId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    throw new Error("Unable to fetch processing history.");
  }

  return data ?? [];
}
