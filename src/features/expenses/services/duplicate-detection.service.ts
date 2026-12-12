import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type { Json } from "@/types/database.types";
import { scoreDuplicateCandidate } from "@/features/expenses/utils/duplicate-scoring";
import { normalizeMerchantName } from "@/features/expenses/utils/merchant-normalization";

export interface DuplicateCandidateView {
  id: string;
  expense_id: string;
  candidate_expense_id: string;
  similarity_score: number;
  detection_method: string;
  matching_signals: string[];
  status: string;
  resolution_reason: string | null;
  resolved_at: string | null;
  otherExpense: {
    id: string;
    merchant_name: string | null;
    transaction_date: string | null;
    receipt_number: string | null;
    currency: string | null;
    total_amount: number | null;
    payment_method: string | null;
    status: string;
    receipt_id: string | null;
  };
}

export async function evaluateDuplicateCandidatesForExpense(
  supabase: TypedSupabaseClient,
  userId: string,
  expenseId: string
): Promise<number> {
  const { data: source, error: srcErr } = await supabase
    .from("expenses")
    .select(
      "id, merchant_name, normalized_merchant, transaction_date, currency, total_amount, receipt_number, status"
    )
    .eq("id", expenseId)
    .eq("user_id", userId)
    .maybeSingle();

  if (srcErr || !source || source.status === "rejected") {
    return 0;
  }

  let candidateQuery = supabase
    .from("expenses")
    .select(
      "id, merchant_name, transaction_date, currency, total_amount, receipt_number, status"
    )
    .eq("user_id", userId)
    .neq("id", expenseId)
    .neq("status", "rejected")
    .limit(50);

  if (source.currency) {
    candidateQuery = candidateQuery.eq("currency", source.currency);
  }

  const { data: candidates, error: candErr } = await candidateQuery;
  if (candErr || !candidates || candidates.length === 0) {
    return 0;
  }

  let flaggedCount = 0;

  for (const cand of candidates) {
    const scored = scoreDuplicateCandidate(
      {
        merchantName: source.merchant_name,
        transactionDate: source.transaction_date,
        currency: source.currency,
        totalAmount: source.total_amount,
        receiptNumber: source.receipt_number,
      },
      {
        merchantName: cand.merchant_name,
        transactionDate: cand.transaction_date,
        currency: cand.currency,
        totalAmount: cand.total_amount,
        receiptNumber: cand.receipt_number,
      }
    );

    if (scored.label === "insufficient_evidence") {
      continue;
    }

    const [firstId, secondId] =
      source.id < cand.id ? [source.id, cand.id] : [cand.id, source.id];

    const { data: existingPair } = await supabase
      .from("expense_duplicate_candidates")
      .select("id, status")
      .or(
        `and(expense_id.eq.${firstId},candidate_expense_id.eq.${secondId}),and(expense_id.eq.${secondId},candidate_expense_id.eq.${firstId})`
      )
      .maybeSingle();

    if (existingPair) {
      if (existingPair.status === "pending") {
        await supabase
          .from("expense_duplicate_candidates")
          .update({
            similarity_score: scored.score,
            matching_signals: scored.signals as unknown as Json,
          })
          .eq("id", existingPair.id)
          .eq("user_id", userId);
        flaggedCount += 1;
      }
      continue;
    }

    const { error: insertErr } = await supabase
      .from("expense_duplicate_candidates")
      .insert({
        user_id: userId,
        expense_id: firstId,
        candidate_expense_id: secondId,
        similarity_score: scored.score,
        detection_method: "transaction_similarity",
        matching_signals: scored.signals as unknown as Json,
        status: "pending",
      });

    if (!insertErr) {
      flaggedCount += 1;
      await supabase.rpc("log_user_activity", {
        p_entity_type: "expense",
        p_entity_id: expenseId,
        p_action: "duplicate_detected",
        p_metadata: {
          candidate_expense_id: cand.id,
          similarity_score: scored.score,
        },
      });
    }
  }

  // Keep normalized_merchant synced if missing
  const norm = normalizeMerchantName(source.merchant_name);
  if (norm && norm !== source.normalized_merchant) {
    await supabase
      .from("expenses")
      .update({ normalized_merchant: norm })
      .eq("id", expenseId)
      .eq("user_id", userId);
  }

  return flaggedCount;
}

export async function getDuplicateCandidatesForExpense(
  supabase: TypedSupabaseClient,
  userId: string,
  expenseId: string
): Promise<DuplicateCandidateView[]> {
  const { data: rows, error } = await supabase
    .from("expense_duplicate_candidates")
    .select(
      "id, expense_id, candidate_expense_id, similarity_score, detection_method, matching_signals, status, resolution_reason, resolved_at"
    )
    .eq("user_id", userId)
    .or(`expense_id.eq.${expenseId},candidate_expense_id.eq.${expenseId}`)
    .order("similarity_score", { ascending: false });

  if (error || !rows || rows.length === 0) {
    return [];
  }

  const otherIds = rows.map((r) =>
    r.expense_id === expenseId ? r.candidate_expense_id : r.expense_id
  );

  const { data: others } = await supabase
    .from("expenses")
    .select(
      "id, merchant_name, transaction_date, receipt_number, currency, total_amount, payment_method, status, receipt_id"
    )
    .eq("user_id", userId)
    .in("id", otherIds);

  const otherMap = new Map((others ?? []).map((o) => [o.id, o]));

  const views: DuplicateCandidateView[] = [];
  for (const row of rows) {
    const otherId =
      row.expense_id === expenseId ? row.candidate_expense_id : row.expense_id;
    const other = otherMap.get(otherId);
    if (!other) continue;

    views.push({
      id: row.id,
      expense_id: row.expense_id,
      candidate_expense_id: row.candidate_expense_id,
      similarity_score: row.similarity_score,
      detection_method: row.detection_method,
      matching_signals: Array.isArray(row.matching_signals)
        ? (row.matching_signals as string[])
        : [],
      status: row.status,
      resolution_reason: row.resolution_reason,
      resolved_at: row.resolved_at,
      otherExpense: {
        ...other,
        total_amount:
          other.total_amount !== null ? Number(other.total_amount) : null,
      },
    });
  }

  return views;
}

export async function resolveDuplicateCandidate(params: {
  supabase: TypedSupabaseClient;
  userId: string;
  expenseId: string;
  candidateId: string;
  action: "keep_both" | "mark_current_duplicate" | "mark_candidate_duplicate";
  reason?: string;
}): Promise<{ ok: boolean; error?: string; status?: number }> {
  const { supabase, userId, expenseId, candidateId, action, reason } = params;

  const { data: row } = await supabase
    .from("expense_duplicate_candidates")
    .select("id, expense_id, candidate_expense_id, status")
    .eq("id", candidateId)
    .eq("user_id", userId)
    .maybeSingle();

  if (
    !row ||
    (row.expense_id !== expenseId && row.candidate_expense_id !== expenseId)
  ) {
    return { ok: false, error: "Duplicate candidate not found.", status: 404 };
  }

  const otherId =
    row.expense_id === expenseId ? row.candidate_expense_id : row.expense_id;

  if (action === "keep_both") {
    await supabase
      .from("expense_duplicate_candidates")
      .update({
        status: "dismissed",
        resolution_reason: reason || "User confirmed separate transactions",
        resolved_at: new Date().toISOString(),
      })
      .eq("id", candidateId)
      .eq("user_id", userId);

    await supabase.rpc("log_user_activity", {
      p_entity_type: "expense",
      p_entity_id: expenseId,
      p_action: "duplicate_dismissed",
      p_metadata: { candidate_id: candidateId },
    });

    return { ok: true };
  }

  const targetToReject =
    action === "mark_current_duplicate" ? expenseId : otherId;

  // Prevent rejecting an expense already included in a finalized report
  const { data: finalizedRefs } = await supabase
    .from("report_items")
    .select("report_id, reports!inner(status)")
    .eq("expense_id", targetToReject)
    .eq("user_id", userId)
    .limit(5);

  const hasFinalized = (finalizedRefs ?? []).some((item) => {
    const r = Array.isArray(item.reports) ? item.reports[0] : item.reports;
    return r?.status === "finalized";
  });

  if (hasFinalized) {
    return {
      ok: false,
      error:
        "Cannot mark this expense as duplicate because it is included in a finalized report.",
      status: 409,
    };
  }

  await supabase
    .from("expenses")
    .update({
      status: "rejected",
      rejection_reason: reason || "Confirmed duplicate expense",
    })
    .eq("id", targetToReject)
    .eq("user_id", userId);

  await supabase
    .from("expense_duplicate_candidates")
    .update({
      status: "confirmed_duplicate",
      resolution_reason: reason || `Marked ${targetToReject} as duplicate`,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", candidateId)
    .eq("user_id", userId);

  await supabase.rpc("log_user_activity", {
    p_entity_type: "expense",
    p_entity_id: targetToReject,
    p_action: "duplicate_confirmed",
    p_metadata: { candidate_id: candidateId },
  });

  return { ok: true };
}
