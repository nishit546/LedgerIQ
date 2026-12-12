import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { listCategories } from "@/services/categories.service";
import { createReceiptSignedPreviewUrl } from "@/features/receipts/services/storage.service";
import { getDuplicateCandidatesForExpense } from "@/features/expenses/services/duplicate-detection.service";
import { ErrorState } from "@/components/shared/error-state";
import {
  ExpenseReviewWorkspace,
  type ReviewExpenseData,
  type ReviewLineItem,
  type ReviewReceiptInfo,
  type ReviewRevisionItem,
} from "@/features/expenses/components/expense-review-workspace";

export const metadata: Metadata = {
  title: "Review Expense",
  description: "Verify extracted expense fields against the original receipt.",
};

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const user = await requireAuthenticatedUser(
    `${APP_CONFIG.routes.expenses}/${parsedId.data}`
  );
  const supabase = await tryCreateSupabaseServerClient();

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to review expenses."
      />
    );
  }

  const { data: expenseRow, error: expenseErr } = await supabase
    .from("expenses")
    .select(
      "id, receipt_id, revision, status, source, merchant_name, merchant_address, receipt_number, transaction_date, category_id, description, currency, subtotal, tax_amount, discount_amount, total_amount, payment_method, notes, rejection_reason, verified_at, confidence_metadata, updated_at"
    )
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (expenseErr) {
    return (
      <ErrorState
        title="Unable to load expense"
        description={expenseErr.message}
      />
    );
  }

  if (!expenseRow) {
    notFound();
  }

  const [categories, itemsRes, revisionsRes, duplicates, receiptRes] =
    await Promise.all([
      listCategories(supabase),
      supabase
        .from("expense_items")
        .select("id, item_name, quantity, unit_price, tax_amount, total_price")
        .eq("expense_id", expenseRow.id)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("expense_revisions")
        .select("id, revision, action, changes, created_at")
        .eq("expense_id", expenseRow.id)
        .eq("user_id", user.id)
        .order("revision", { ascending: false })
        .limit(20),
      getDuplicateCandidatesForExpense(supabase, user.id, expenseRow.id),
      expenseRow.receipt_id
        ? supabase
            .from("receipts")
            .select(
              "id, original_filename, storage_path, mime_type, extracted_data, raw_ocr_text"
            )
            .eq("id", expenseRow.receipt_id)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

  let receiptInfo: ReviewReceiptInfo | null = null;
  if (receiptRes.data) {
    const signedUrl = await createReceiptSignedPreviewUrl(
      supabase,
      receiptRes.data.storage_path
    );
    receiptInfo = {
      id: receiptRes.data.id,
      original_filename: receiptRes.data.original_filename,
      mime_type: receiptRes.data.mime_type,
      signedUrl,
      extracted_data: receiptRes.data.extracted_data,
      raw_ocr_text: receiptRes.data.raw_ocr_text,
    };
  }

  const expense: ReviewExpenseData = {
    id: expenseRow.id,
    revision: expenseRow.revision,
    status: expenseRow.status,
    source: expenseRow.source,
    merchant_name: expenseRow.merchant_name,
    merchant_address: expenseRow.merchant_address,
    receipt_number: expenseRow.receipt_number,
    transaction_date: expenseRow.transaction_date,
    category_id: expenseRow.category_id,
    description: expenseRow.description,
    currency: expenseRow.currency ?? "INR",
    subtotal:
      expenseRow.subtotal !== null ? Number(expenseRow.subtotal) : null,
    tax_amount:
      expenseRow.tax_amount !== null ? Number(expenseRow.tax_amount) : null,
    discount_amount:
      expenseRow.discount_amount !== null
        ? Number(expenseRow.discount_amount)
        : null,
    total_amount:
      expenseRow.total_amount !== null ? Number(expenseRow.total_amount) : null,
    payment_method: expenseRow.payment_method,
    notes: expenseRow.notes,
    rejection_reason: expenseRow.rejection_reason,
    verified_at: expenseRow.verified_at,
    ai_confidence:
      expenseRow.confidence_metadata &&
      typeof expenseRow.confidence_metadata === "object" &&
      !Array.isArray(expenseRow.confidence_metadata) &&
      typeof (expenseRow.confidence_metadata as Record<string, unknown>).overall_confidence === "number"
        ? Number((expenseRow.confidence_metadata as Record<string, unknown>).overall_confidence)
        : null,
    updated_at: expenseRow.updated_at,
  };

  const lineItems: ReviewLineItem[] = (itemsRes.data ?? []).map((item) => ({
    id: item.id,
    item_name: item.item_name,
    quantity: item.quantity !== null ? Number(item.quantity) : null,
    unit_price: item.unit_price !== null ? Number(item.unit_price) : null,
    tax_amount: item.tax_amount !== null ? Number(item.tax_amount) : null,
    total_price: item.total_price !== null ? Number(item.total_price) : null,
  }));

  const revisions: ReviewRevisionItem[] = (revisionsRes.data ?? []).map((r) => {
    const changesObj =
      r.changes && typeof r.changes === "object" && !Array.isArray(r.changes)
        ? (r.changes as Record<string, unknown>)
        : {};
    const changedFields = Array.isArray(changesObj.changedFields)
      ? changesObj.changedFields.filter((v): v is string => typeof v === "string")
      : Object.keys(changesObj).filter(
          (k) => k !== "reason" && k !== "acknowledgedWarnings"
        );
    const reason =
      typeof changesObj.reason === "string" ? changesObj.reason : null;

    return {
      id: r.id,
      revision_number: r.revision,
      change_type: r.action,
      changed_fields: changedFields,
      reason,
      created_at: r.created_at,
    };
  });

  return (
    <ExpenseReviewWorkspace
      expense={expense}
      lineItems={lineItems}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      receipt={receiptInfo}
      duplicates={duplicates}
      revisions={revisions}
    />
  );
}
