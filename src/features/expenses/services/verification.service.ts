import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type { Json } from "@/types/database.types";
import { validateExpenseForVerification } from "@/features/expenses/utils/verification-validation";
import { normalizeMerchantName } from "@/features/expenses/utils/merchant-normalization";
import { evaluateDuplicateCandidatesForExpense } from "@/features/expenses/services/duplicate-detection.service";

export interface ServiceOutcome<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

async function syncReceiptStatusFromExpenses(
  supabase: TypedSupabaseClient,
  userId: string,
  receiptId: string | null
) {
  if (!receiptId) return;

  const { data: linked } = await supabase
    .from("expenses")
    .select("status")
    .eq("user_id", userId)
    .eq("receipt_id", receiptId);

  if (!linked || linked.length === 0) return;

  const allResolved = linked.every(
    (e) => e.status === "verified" || e.status === "rejected"
  );
  const anyVerified = linked.some((e) => e.status === "verified");

  const nextReceiptStatus =
    allResolved && anyVerified ? "verified" : "needs_review";

  await supabase
    .from("receipts")
    .update({ status: nextReceiptStatus })
    .eq("id", receiptId)
    .eq("user_id", userId);
}

export async function verifyExpenseForUser(params: {
  supabase: TypedSupabaseClient;
  userId: string;
  expenseId: string;
  expectedRevision: number;
  acknowledgedWarnings?: string[];
}): Promise<ServiceOutcome<{ id: string; revision: number; status: string }>> {
  const {
    supabase,
    userId,
    expenseId,
    expectedRevision,
    acknowledgedWarnings = [],
  } = params;

  const { data: expense, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("id", expenseId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !expense) {
    return { ok: false, error: "Expense not found.", status: 404 };
  }

  if (expense.revision !== expectedRevision) {
    return {
      ok: false,
      error:
        "This expense was modified in another session. Reload the latest record before verifying.",
      status: 409,
    };
  }

  // Check unresolved pending duplicate candidates
  const { data: pendingDups } = await supabase
    .from("expense_duplicate_candidates")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "pending")
    .or(`expense_id.eq.${expenseId},candidate_expense_id.eq.${expenseId}`)
    .limit(1);

  if (pendingDups && pendingDups.length > 0) {
    return {
      ok: false,
      error:
        "Resolve pending duplicate candidate warnings before verifying this expense.",
      status: 400,
    };
  }

  const { data: lineItems } = await supabase
    .from("expense_items")
    .select("item_name, quantity, unit_price, total_price")
    .eq("expense_id", expenseId)
    .eq("user_id", userId);

  const validation = validateExpenseForVerification({
    merchant_name: expense.merchant_name,
    transaction_date: expense.transaction_date,
    currency: expense.currency,
    subtotal: expense.subtotal,
    tax_amount: expense.tax_amount,
    discount_amount: expense.discount_amount,
    total_amount: expense.total_amount,
    line_items: lineItems ?? [],
  });

  if (!validation.canVerify) {
    return {
      ok: false,
      error:
        validation.blockingErrors[0]?.message ??
        "Expense is missing required fields for verification.",
      status: 400,
    };
  }

  const nextRevision = expense.revision + 1;
  const nowIso = new Date().toISOString();

  const { data: updated, error: updateErr } = await supabase
    .from("expenses")
    .update({
      status: "verified",
      verified_at: nowIso,
      revision: nextRevision,
      rejection_reason: null,
      verification_metadata: {
        verified_by: userId,
        verified_at: nowIso,
        acknowledged_warnings: acknowledgedWarnings,
      } as unknown as Json,
    })
    .eq("id", expenseId)
    .eq("user_id", userId)
    .eq("revision", expectedRevision)
    .select("id, revision, status")
    .maybeSingle();

  if (updateErr || !updated) {
    return {
      ok: false,
      error: "Verification conflict detected. Please reload and try again.",
      status: 409,
    };
  }

  await Promise.all([
    supabase.from("expense_revisions").insert({
      user_id: userId,
      expense_id: expenseId,
      revision: nextRevision,
      action: "verified",
      changes: {
        acknowledged_warnings: acknowledgedWarnings,
      } as unknown as Json,
    }),
    supabase.rpc("log_user_activity", {
      p_entity_type: "expense",
      p_entity_id: expenseId,
      p_action: "expense_verified",
      p_metadata: { revision: nextRevision },
    }),
    syncReceiptStatusFromExpenses(supabase, userId, expense.receipt_id),
  ]);

  return { ok: true, data: updated };
}

export async function rejectExpenseForUser(params: {
  supabase: TypedSupabaseClient;
  userId: string;
  expenseId: string;
  expectedRevision: number;
  reason: string;
}): Promise<ServiceOutcome<{ id: string; revision: number; status: string }>> {
  const { supabase, userId, expenseId, expectedRevision, reason } = params;

  const { data: expense } = await supabase
    .from("expenses")
    .select("id, revision, receipt_id")
    .eq("id", expenseId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!expense) {
    return { ok: false, error: "Expense not found.", status: 404 };
  }

  if (expense.revision !== expectedRevision) {
    return {
      ok: false,
      error: "Expense was updated elsewhere. Reload before rejecting.",
      status: 409,
    };
  }

  const nextRevision = expense.revision + 1;
  const { data: updated, error } = await supabase
    .from("expenses")
    .update({
      status: "rejected",
      rejection_reason: reason,
      verified_at: null,
      revision: nextRevision,
    })
    .eq("id", expenseId)
    .eq("user_id", userId)
    .eq("revision", expectedRevision)
    .select("id, revision, status")
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: "Failed to reject expense.", status: 409 };
  }

  await Promise.all([
    supabase.from("expense_revisions").insert({
      user_id: userId,
      expense_id: expenseId,
      revision: nextRevision,
      action: "rejected",
      changes: { reason } as unknown as Json,
    }),
    supabase.rpc("log_user_activity", {
      p_entity_type: "expense",
      p_entity_id: expenseId,
      p_action: "expense_rejected",
      p_metadata: { reason },
    }),
    syncReceiptStatusFromExpenses(supabase, userId, expense.receipt_id),
  ]);

  return { ok: true, data: updated };
}

export async function restoreExpenseForUser(params: {
  supabase: TypedSupabaseClient;
  userId: string;
  expenseId: string;
  expectedRevision: number;
}): Promise<ServiceOutcome<{ id: string; revision: number; status: string }>> {
  const { supabase, userId, expenseId, expectedRevision } = params;

  const { data: expense } = await supabase
    .from("expenses")
    .select("id, revision, status, receipt_id")
    .eq("id", expenseId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!expense) {
    return { ok: false, error: "Expense not found.", status: 404 };
  }
  if (expense.revision !== expectedRevision) {
    return {
      ok: false,
      error: "Expense was modified elsewhere. Reload first.",
      status: 409,
    };
  }

  const nextRevision = expense.revision + 1;
  const { data: updated, error } = await supabase
    .from("expenses")
    .update({
      status: "needs_review",
      rejection_reason: null,
      revision: nextRevision,
    })
    .eq("id", expenseId)
    .eq("user_id", userId)
    .eq("revision", expectedRevision)
    .select("id, revision, status")
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: "Failed to restore expense.", status: 409 };
  }

  await Promise.all([
    supabase.from("expense_revisions").insert({
      user_id: userId,
      expense_id: expenseId,
      revision: nextRevision,
      action: "restored",
      changes: { from: expense.status, to: "needs_review" } as unknown as Json,
    }),
    supabase.rpc("log_user_activity", {
      p_entity_type: "expense",
      p_entity_id: expenseId,
      p_action: "expense_restored",
      p_metadata: { revision: nextRevision },
    }),
    evaluateDuplicateCandidatesForExpense(supabase, userId, expenseId),
    syncReceiptStatusFromExpenses(supabase, userId, expense.receipt_id),
  ]);

  return { ok: true, data: updated };
}

export async function updateExpenseWithRevision(params: {
  supabase: TypedSupabaseClient;
  userId: string;
  expenseId: string;
  expectedRevision: number;
  confirmVerifiedEdit: boolean;
  patch: {
    category_id?: string | null;
    merchant_name?: string | null;
    merchant_address?: string | null;
    receipt_number?: string | null;
    transaction_date?: string | null;
    description?: string | null;
    currency?: string | null;
    subtotal?: number | null;
    tax_amount?: number | null;
    discount_amount?: number | null;
    total_amount?: number | null;
    payment_method?: string | null;
    notes?: string | null;
    line_items?: Array<{
      item_name: string;
      quantity?: number | null;
      unit_price?: number | null;
      tax_amount?: number | null;
      total_price?: number | null;
    }>;
  };
}): Promise<ServiceOutcome<{ id: string; revision: number; status: string }>> {
  const {
    supabase,
    userId,
    expenseId,
    expectedRevision,
    confirmVerifiedEdit,
    patch,
  } = params;

  const { data: current } = await supabase
    .from("expenses")
    .select("*")
    .eq("id", expenseId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!current) {
    return { ok: false, error: "Expense not found.", status: 404 };
  }

  if (current.revision !== expectedRevision) {
    return {
      ok: false,
      error:
        "Stale edit detected: this expense was updated in another tab or session. Reload the latest version.",
      status: 409,
    };
  }

  if (current.status === "verified" && !confirmVerifiedEdit) {
    return {
      ok: false,
      error:
        "Editing a verified expense revokes its verification status. Please confirm the edit.",
      status: 409,
    };
  }

  const nextMerchant =
    patch.merchant_name !== undefined ? patch.merchant_name : current.merchant_name;
  const nextStatus =
    current.status === "verified" ? "needs_review" : current.status;
  const nextRevision = current.revision + 1;

  const { data: updated, error: updateErr } = await supabase
    .from("expenses")
    .update({
      category_id:
        patch.category_id !== undefined ? patch.category_id : current.category_id,
      merchant_name: nextMerchant,
      normalized_merchant: normalizeMerchantName(nextMerchant),
      merchant_address:
        patch.merchant_address !== undefined
          ? patch.merchant_address
          : current.merchant_address,
      receipt_number:
        patch.receipt_number !== undefined
          ? patch.receipt_number
          : current.receipt_number,
      transaction_date:
        patch.transaction_date !== undefined
          ? patch.transaction_date
          : current.transaction_date,
      description:
        patch.description !== undefined ? patch.description : current.description,
      currency:
        patch.currency !== undefined ? patch.currency : current.currency,
      subtotal:
        patch.subtotal !== undefined ? patch.subtotal : current.subtotal,
      tax_amount:
        patch.tax_amount !== undefined ? patch.tax_amount : current.tax_amount,
      discount_amount:
        patch.discount_amount !== undefined
          ? patch.discount_amount
          : current.discount_amount,
      total_amount:
        patch.total_amount !== undefined
          ? patch.total_amount
          : current.total_amount,
      payment_method:
        patch.payment_method !== undefined
          ? patch.payment_method
          : current.payment_method,
      notes: patch.notes !== undefined ? patch.notes : current.notes,
      status: nextStatus,
      verified_at: current.status === "verified" ? null : current.verified_at,
      revision: nextRevision,
    })
    .eq("id", expenseId)
    .eq("user_id", userId)
    .eq("revision", expectedRevision)
    .select("id, revision, status")
    .maybeSingle();

  if (updateErr || !updated) {
    return {
      ok: false,
      error: "Concurrent update conflict. Please reload.",
      status: 409,
    };
  }

  if (patch.line_items !== undefined) {
    await supabase
      .from("expense_items")
      .delete()
      .eq("expense_id", expenseId)
      .eq("user_id", userId);

    if (patch.line_items.length > 0) {
      await supabase.from("expense_items").insert(
        patch.line_items.map((item, idx) => ({
          user_id: userId,
          expense_id: expenseId,
          item_name: item.item_name,
          quantity: item.quantity ?? null,
          unit_price: item.unit_price ?? null,
          tax_amount: item.tax_amount ?? null,
          total_price: item.total_price ?? null,
          position: idx,
        }))
      );
    }
  }

  const actionName =
    current.status === "verified" ? "verification_revoked" : "updated";

  await Promise.all([
    supabase.from("expense_revisions").insert({
      user_id: userId,
      expense_id: expenseId,
      revision: nextRevision,
      action: actionName,
      changes: { updated_fields: Object.keys(patch) } as unknown as Json,
    }),
    supabase.rpc("log_user_activity", {
      p_entity_type: "expense",
      p_entity_id: expenseId,
      p_action:
        current.status === "verified"
          ? "expense_verification_revoked"
          : "expense_updated",
      p_metadata: { revision: nextRevision },
    }),
    evaluateDuplicateCandidatesForExpense(supabase, userId, expenseId),
    syncReceiptStatusFromExpenses(supabase, userId, current.receipt_id),
  ]);

  return { ok: true, data: updated };
}
