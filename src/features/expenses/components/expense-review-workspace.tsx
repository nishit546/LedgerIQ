"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  FileText,
  History,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import { ImagePreview } from "@/features/receipts/components/image-preview";
import { DuplicateComparisonDialog } from "@/features/expenses/components/duplicate-comparison-dialog";
import { validateExpenseForVerification } from "@/features/expenses/utils/verification-validation";
import type { DuplicateCandidateView } from "@/features/expenses/services/duplicate-detection.service";
import type { Json } from "@/types/database.types";

const PdfPreview = dynamic(
  () =>
    import("@/features/receipts/components/pdf-preview").then(
      (mod) => mod.PdfPreview
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-md border border-border bg-muted/30 text-sm text-muted-foreground">
        Loading PDF viewer...
      </div>
    ),
  }
);

export interface ReviewCategoryOption {
  id: string;
  name: string;
}

export interface ReviewLineItem {
  id?: string;
  item_name: string;
  quantity: number | null;
  unit_price: number | null;
  tax_amount: number | null;
  total_price: number | null;
}

export interface ReviewRevisionItem {
  id: string;
  revision_number: number;
  change_type: string;
  changed_fields: string[];
  reason: string | null;
  created_at: string;
}

export interface ReviewReceiptInfo {
  id: string;
  original_filename: string;
  mime_type: string;
  signedUrl: string | null;
  extracted_data: Json | null;
  raw_ocr_text: string | null;
}

export interface ReviewExpenseData {
  id: string;
  revision: number;
  status: string;
  source: string;
  merchant_name: string | null;
  merchant_address: string | null;
  receipt_number: string | null;
  transaction_date: string | null;
  category_id: string | null;
  description: string | null;
  currency: string;
  subtotal: number | null;
  tax_amount: number | null;
  discount_amount: number | null;
  total_amount: number | null;
  payment_method: string | null;
  notes: string | null;
  rejection_reason: string | null;
  verified_at: string | null;
  ai_confidence: number | null;
  updated_at: string;
}

interface ExtractedSuggestion {
  merchant_name?: string | null;
  merchant_address?: string | null;
  receipt_number?: string | null;
  transaction_date?: string | null;
  currency?: string | null;
  subtotal?: number | null;
  tax_amount?: number | null;
  discount_amount?: number | null;
  total_amount?: number | null;
  payment_method?: string | null;
  notes?: string | null;
}

function mapExpenseBadge(status: string): { badge: ExpenseStatus; label: string } {
  switch (status) {
    case "verified":
      return { badge: "verified", label: "Verified" };
    case "needs_review":
      return { badge: "needs_review", label: "Needs review" };
    case "rejected":
      return { badge: "flagged", label: "Rejected" };
    default:
      return { badge: "pending", label: "Draft" };
  }
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractSuggestionFromJson(raw: Json | null): ExtractedSuggestion | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, Json | undefined>;
  const numOrNull = (val: Json | undefined): number | null =>
    typeof val === "number" && Number.isFinite(val) ? val : null;
  const strOrNull = (val: Json | undefined): string | null =>
    typeof val === "string" && val.trim() ? val.trim() : null;

  return {
    merchant_name: strOrNull(obj.merchant_name),
    merchant_address: strOrNull(obj.merchant_address),
    receipt_number: strOrNull(obj.receipt_number),
    transaction_date: strOrNull(obj.transaction_date),
    currency: strOrNull(obj.currency),
    subtotal: numOrNull(obj.subtotal),
    tax_amount: numOrNull(obj.tax_amount),
    discount_amount: numOrNull(obj.discount_amount),
    total_amount: numOrNull(obj.total_amount),
    payment_method: strOrNull(obj.payment_method),
    notes: strOrNull(obj.notes),
  };
}

export function ExpenseReviewWorkspace({
  expense: initialExpense,
  lineItems: initialLineItems,
  categories,
  receipt,
  duplicates: initialDuplicates,
  revisions,
}: {
  expense: ReviewExpenseData;
  lineItems: ReviewLineItem[];
  categories: ReviewCategoryOption[];
  receipt: ReviewReceiptInfo | null;
  duplicates: DuplicateCandidateView[];
  revisions: ReviewRevisionItem[];
}) {
  const router = useRouter();

  const [revision, setRevision] = useState(initialExpense.revision);
  const [status, setStatus] = useState(initialExpense.status);
  const [rejectionReasonState, setRejectionReasonState] = useState(
    initialExpense.rejection_reason
  );

  // Editable form state
  const [merchantName, setMerchantName] = useState(
    initialExpense.merchant_name ?? ""
  );
  const [merchantAddress, setMerchantAddress] = useState(
    initialExpense.merchant_address ?? ""
  );
  const [receiptNumber, setReceiptNumber] = useState(
    initialExpense.receipt_number ?? ""
  );
  const [transactionDate, setTransactionDate] = useState(
    initialExpense.transaction_date ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    initialExpense.category_id ?? ""
  );
  const [description, setDescription] = useState(
    initialExpense.description ?? ""
  );
  const [currency, setCurrency] = useState(initialExpense.currency || "INR");
  const [subtotal, setSubtotal] = useState(
    initialExpense.subtotal !== null ? String(initialExpense.subtotal) : ""
  );
  const [taxAmount, setTaxAmount] = useState(
    initialExpense.tax_amount !== null ? String(initialExpense.tax_amount) : ""
  );
  const [discountAmount, setDiscountAmount] = useState(
    initialExpense.discount_amount !== null
      ? String(initialExpense.discount_amount)
      : ""
  );
  const [totalAmount, setTotalAmount] = useState(
    initialExpense.total_amount !== null
      ? String(initialExpense.total_amount)
      : ""
  );
  const [paymentMethod, setPaymentMethod] = useState(
    initialExpense.payment_method ?? ""
  );
  const [notes, setNotes] = useState(initialExpense.notes ?? "");
  const [lineItems, setLineItems] = useState<ReviewLineItem[]>(initialLineItems);

  // UI state
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [recheckingDupes, setRecheckingDupes] = useState(false);

  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReasonInput, setRejectReasonInput] = useState("");
  const [showVerifiedEditConfirm, setShowVerifiedEditConfirm] = useState(false);
  const [activeDuplicate, setActiveDuplicate] =
    useState<DuplicateCandidateView | null>(null);
  const [showRawOcr, setShowRawOcr] = useState(false);

  const aiSuggestion = useMemo(
    () => extractSuggestionFromJson(receipt?.extracted_data ?? null),
    [receipt?.extracted_data]
  );

  const unresolvedDuplicates = useMemo(
    () => initialDuplicates.filter((d) => d.status === "pending_review"),
    [initialDuplicates]
  );

  const validation = useMemo(() => {
    return validateExpenseForVerification({
      merchant_name: merchantName || null,
      transaction_date: transactionDate || null,
      currency: currency || null,
      subtotal: parseOptionalNumber(subtotal),
      tax_amount: parseOptionalNumber(taxAmount),
      discount_amount: parseOptionalNumber(discountAmount),
      total_amount: parseOptionalNumber(totalAmount),
      line_items: lineItems.map((item) => ({
        item_name: item.item_name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.total_price,
      })),
    });
  }, [
    merchantName,
    transactionDate,
    currency,
    subtotal,
    taxAmount,
    discountAmount,
    totalAmount,
    lineItems,
  ]);

  const isLockedVerified = status === "verified";
  const isRejected = status === "rejected";

  function handleDownloadReceipt() {
    if (!receipt?.signedUrl) return;
    window.open(receipt.signedUrl, "_blank", "noopener,noreferrer");
  }

  function restoreFromAiExtraction() {
    if (!aiSuggestion) return;
    if (aiSuggestion.merchant_name !== undefined) {
      setMerchantName(aiSuggestion.merchant_name ?? "");
    }
    if (aiSuggestion.merchant_address !== undefined) {
      setMerchantAddress(aiSuggestion.merchant_address ?? "");
    }
    if (aiSuggestion.receipt_number !== undefined) {
      setReceiptNumber(aiSuggestion.receipt_number ?? "");
    }
    if (aiSuggestion.transaction_date !== undefined) {
      setTransactionDate(aiSuggestion.transaction_date ?? "");
    }
    if (aiSuggestion.currency) {
      setCurrency(aiSuggestion.currency);
    }
    setSubtotal(
      aiSuggestion.subtotal !== null && aiSuggestion.subtotal !== undefined
        ? String(aiSuggestion.subtotal)
        : ""
    );
    setTaxAmount(
      aiSuggestion.tax_amount !== null && aiSuggestion.tax_amount !== undefined
        ? String(aiSuggestion.tax_amount)
        : ""
    );
    setDiscountAmount(
      aiSuggestion.discount_amount !== null &&
        aiSuggestion.discount_amount !== undefined
        ? String(aiSuggestion.discount_amount)
        : ""
    );
    setTotalAmount(
      aiSuggestion.total_amount !== null && aiSuggestion.total_amount !== undefined
        ? String(aiSuggestion.total_amount)
        : ""
    );
    if (aiSuggestion.payment_method !== undefined) {
      setPaymentMethod(aiSuggestion.payment_method ?? "");
    }
    toast.info("Form populated with original AI-extracted values. Save to apply.");
  }

  function addLineItem() {
    setLineItems((prev) => [
      ...prev,
      {
        item_name: "",
        quantity: 1,
        unit_price: null,
        tax_amount: null,
        total_price: null,
      },
    ]);
  }

  function updateLineItem(
    index: number,
    patch: Partial<ReviewLineItem>
  ) {
    setLineItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function removeLineItem(index: number) {
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function saveChanges(confirmVerifiedEdit = false): Promise<boolean> {
    if (saving) return false;
    if (isLockedVerified && !confirmVerifiedEdit) {
      setShowVerifiedEditConfirm(true);
      return false;
    }

    setSaving(true);
    try {
      const cleanedItems = lineItems
        .filter((item) => item.item_name.trim().length > 0)
        .map((item) => ({
          id: item.id,
          item_name: item.item_name.trim(),
          quantity: item.quantity,
          unit_price: item.unit_price,
          tax_amount: item.tax_amount,
          total_price: item.total_price,
        }));

      const res = await fetch(`/api/expenses/${initialExpense.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: revision,
          category_id: categoryId || null,
          merchant_name: merchantName.trim() || null,
          merchant_address: merchantAddress.trim() || null,
          receipt_number: receiptNumber.trim() || null,
          transaction_date: transactionDate || null,
          description: description.trim() || null,
          currency: (currency || "INR").trim().toUpperCase(),
          subtotal: parseOptionalNumber(subtotal),
          tax_amount: parseOptionalNumber(taxAmount),
          discount_amount: parseOptionalNumber(discountAmount),
          total_amount: parseOptionalNumber(totalAmount),
          payment_method: paymentMethod.trim() || null,
          notes: notes.trim() || null,
          line_items: cleanedItems,
          confirmVerifiedEdit,
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409) {
          toast.error(
            body.error ||
              "This expense was modified elsewhere. Refreshing latest data."
          );
          router.refresh();
          return false;
        }
        toast.error(body.error || "Failed to save changes.");
        return false;
      }

      if (body.expense?.revision) {
        setRevision(body.expense.revision);
      }
      if (body.expense?.status) {
        setStatus(body.expense.status);
      }
      setShowVerifiedEditConfirm(false);
      toast.success(
        body.verificationRevoked
          ? "Changes saved. Status reverted to Needs Review."
          : "Expense changes saved."
      );
      router.refresh();
      return true;
    } catch {
      toast.error("Network error while saving expense.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify() {
    if (verifying || saving) return;
    if (!validation.canVerify) {
      toast.error("Resolve all blocking validation errors before verifying.");
      return;
    }
    if (unresolvedDuplicates.length > 0) {
      toast.error(
        "Resolve all pending duplicate warnings before verifying this expense."
      );
      return;
    }

    setVerifying(true);
    try {
      // Save current edits first if not verified yet
      const saved = await saveChanges(false);
      if (!saved) {
        setVerifying(false);
        return;
      }

      // Use latest revision after save (+1 if saved)
      const res = await fetch(`/api/expenses/${initialExpense.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: revision + 1,
          acknowledgedWarnings: validation.reviewWarnings.map((w) => w.code),
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || "Could not verify expense.");
        router.refresh();
        return;
      }

      setStatus("verified");
      if (body.expense?.revision) {
        setRevision(body.expense.revision);
      }
      toast.success("Expense verified and approved.");
      router.refresh();
    } catch {
      toast.error("Network error while verifying expense.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleReject() {
    if (rejecting || rejectReasonInput.trim().length < 2) return;
    setRejecting(true);
    try {
      const res = await fetch(`/api/expenses/${initialExpense.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: revision,
          reason: rejectReasonInput.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || "Could not reject expense.");
        return;
      }
      setStatus("rejected");
      setRejectionReasonState(rejectReasonInput.trim());
      if (body.expense?.revision) setRevision(body.expense.revision);
      setShowRejectDialog(false);
      setRejectReasonInput("");
      toast.success("Expense marked as rejected.");
      router.refresh();
    } catch {
      toast.error("Network error while rejecting expense.");
    } finally {
      setRejecting(false);
    }
  }

  async function handleRestore() {
    if (restoring) return;
    setRestoring(true);
    try {
      const res = await fetch(`/api/expenses/${initialExpense.id}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedRevision: revision }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || "Could not restore expense.");
        return;
      }
      setStatus("needs_review");
      setRejectionReasonState(null);
      if (body.expense?.revision) setRevision(body.expense.revision);
      toast.success("Expense restored to Needs Review.");
      router.refresh();
    } catch {
      toast.error("Network error while restoring expense.");
    } finally {
      setRestoring(false);
    }
  }

  async function handleRecheckDuplicates() {
    if (recheckingDupes) return;
    setRecheckingDupes(true);
    try {
      const res = await fetch(`/api/expenses/${initialExpense.id}/duplicates`, {
        method: "POST",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || "Failed to re-check duplicates.");
        return;
      }
      toast.success(
        `Duplicate check complete (${body.candidatesEvaluated ?? 0} candidate(s) evaluated).`
      );
      router.refresh();
    } catch {
      toast.error("Network error while checking duplicates.");
    } finally {
      setRecheckingDupes(false);
    }
  }

  const isPdf = receipt?.mime_type === "application/pdf";

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/expenses"
            aria-label="Back to expenses"
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight">
                {merchantName || "Untitled Expense"}
              </h1>
              <StatusBadge status={mapExpenseBadge(status).badge} />
              <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                Rev {revision}
              </span>
              {initialExpense.ai_confidence !== null && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  <Sparkles className="h-3 w-3" />
                  AI {Math.round(initialExpense.ai_confidence * 100)}%
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {receipt
                ? `Source: ${receipt.original_filename}`
                : "Manual expense entry"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isRejected ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRestore}
              disabled={restoring}
            >
              {restoring ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              )}
              Restore to Review
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => saveChanges(false)}
                disabled={saving || verifying}
              >
                {saving ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                )}
                {isLockedVerified ? "Save (Re-review)" : "Save Draft"}
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setShowRejectDialog(true)}
                disabled={saving || verifying}
              >
                <XCircle className="mr-1.5 h-3.5 w-3.5" />
                Reject
              </Button>

              {!isLockedVerified && (
                <Button
                  size="sm"
                  onClick={handleVerify}
                  disabled={
                    verifying ||
                    saving ||
                    !validation.canVerify ||
                    unresolvedDuplicates.length > 0
                  }
                >
                  {verifying ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Verify Expense
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Rejection Notice */}
      {isRejected && rejectionReasonState && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-medium">Rejected:</span>{" "}
            {rejectionReasonState}
          </div>
        </div>
      )}

      {/* Duplicate Warnings Banner */}
      {initialDuplicates.length > 0 && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-amber-900">
              <Copy className="h-4 w-4 text-amber-700" />
              {unresolvedDuplicates.length > 0
                ? `${unresolvedDuplicates.length} unresolved potential duplicate(s) detected`
                : `${initialDuplicates.length} duplicate comparison(s) resolved`}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRecheckDuplicates}
              disabled={recheckingDupes}
            >
              {recheckingDupes && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Re-check Duplicates
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {initialDuplicates.map((dupe) => (
              <div
                key={dupe.id}
                className="flex items-center justify-between rounded-md border border-amber-200 bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate font-medium text-foreground">
                    {dupe.otherExpense.merchant_name || "Unknown Merchant"}
                  </div>
                  <div className="text-muted-foreground">
                    {dupe.otherExpense.transaction_date || "No date"} ·{" "}
                    <FinancialAmount
                      amount={dupe.otherExpense.total_amount ?? 0}
                      currency={dupe.otherExpense.currency || "INR"}
                    />{" "}
                    · Score {Math.round(dupe.similarity_score * 100)}%
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] capitalize text-muted-foreground">
                    {dupe.status.replace(/_/g, " ")}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveDuplicate(dupe)}
                  >
                    Compare
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Pane: Document Preview & AI Reference */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Original Document</h2>
              {receipt && (
                <Link
                  href={`/receipts/${receipt.id}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Open in Receipts
                </Link>
              )}
            </div>

            {receipt?.signedUrl ? (
              isPdf ? (
                <PdfPreview
                  signedUrl={receipt.signedUrl}
                  onDownload={handleDownloadReceipt}
                />
              ) : (
                <ImagePreview
                  signedUrl={receipt.signedUrl}
                  filename={receipt.original_filename}
                  onDownload={handleDownloadReceipt}
                />
              )
            ) : (
              <div className="flex h-64 flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
                <FileText className="mb-2 h-8 w-8 opacity-40" />
                <p>No receipt document attached to this expense.</p>
              </div>
            )}
          </div>

          {/* Original AI Extraction Reference */}
          {aiSuggestion && (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  Original AI Extraction
                </div>
                {!isRejected && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={restoreFromAiExtraction}
                  >
                    Restore AI Values
                  </Button>
                )}
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                <dt className="text-muted-foreground">Merchant</dt>
                <dd className="truncate font-medium">
                  {aiSuggestion.merchant_name || "—"}
                </dd>
                <dt className="text-muted-foreground">Date</dt>
                <dd className="font-medium">
                  {aiSuggestion.transaction_date || "—"}
                </dd>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="font-medium tabular-nums">
                  {aiSuggestion.total_amount !== null &&
                  aiSuggestion.total_amount !== undefined ? (
                    <FinancialAmount
                      amount={aiSuggestion.total_amount}
                      currency={aiSuggestion.currency || "INR"}
                    />
                  ) : (
                    "—"
                  )}
                </dd>
                <dt className="text-muted-foreground">Receipt #</dt>
                <dd className="truncate font-medium">
                  {aiSuggestion.receipt_number || "—"}
                </dd>
              </dl>

              {receipt?.raw_ocr_text && (
                <div className="mt-3 border-t border-border pt-2">
                  <button
                    type="button"
                    onClick={() => setShowRawOcr((v) => !v)}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    {showRawOcr ? "Hide raw OCR text" : "View raw OCR text"}
                  </button>
                  {showRawOcr && (
                    <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-[11px] whitespace-pre-wrap text-muted-foreground">
                      {receipt.raw_ocr_text}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Pane: Editable Fields, Validation & Line Items */}
        <div className="space-y-4 lg:col-span-7">
          {/* Real-time Validation Panel */}
          {(validation.blockingErrors.length > 0 ||
            validation.reviewWarnings.length > 0 ||
            validation.infoNotices.length > 0) && (
            <div className="space-y-2 rounded-lg border border-border bg-card p-4">
              <h2 className="text-sm font-semibold">Financial Validation</h2>
              {validation.blockingErrors.map((err) => (
                <div
                  key={err.code}
                  className="flex items-start gap-2 rounded bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
                >
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{err.message}</span>
                </div>
              ))}
              {validation.reviewWarnings.map((warn) => (
                <div
                  key={warn.code}
                  className="flex items-start gap-2 rounded bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{warn.message}</span>
                </div>
              ))}
              {validation.infoNotices.map((info) => (
                <div
                  key={info.code}
                  className="flex items-start gap-2 rounded bg-muted px-2.5 py-1.5 text-xs text-muted-foreground"
                >
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{info.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* Core Financial Fields */}
          <div className="rounded-lg border border-border bg-card p-4">
            <h2 className="mb-4 text-sm font-semibold">Expense Details</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="merchantName">Merchant Name *</Label>
                <Input
                  id="merchantName"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  disabled={isRejected}
                  placeholder="e.g., Blue Tokai Coffee Roasters"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="transactionDate">Transaction Date *</Label>
                <Input
                  id="transactionDate"
                  type="date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  disabled={isRejected}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="categoryId">Category</Label>
                <select
                  id="categoryId"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={isRejected}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="paymentMethod">Payment Method</Label>
                <Input
                  id="paymentMethod"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  disabled={isRejected}
                  placeholder="UPI, Corporate Card, Cash..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="receiptNumber">Receipt / Invoice #</Label>
                <Input
                  id="receiptNumber"
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  disabled={isRejected}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="currency">Currency *</Label>
                <Input
                  id="currency"
                  maxLength={3}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  disabled={isRejected}
                  placeholder="INR"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="subtotal">Subtotal</Label>
                <Input
                  id="subtotal"
                  type="number"
                  step="0.01"
                  value={subtotal}
                  onChange={(e) => setSubtotal(e.target.value)}
                  disabled={isRejected}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taxAmount">Tax</Label>
                <Input
                  id="taxAmount"
                  type="number"
                  step="0.01"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(e.target.value)}
                  disabled={isRejected}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="discountAmount">Discount</Label>
                <Input
                  id="discountAmount"
                  type="number"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  disabled={isRejected}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="totalAmount">Total *</Label>
                <Input
                  id="totalAmount"
                  type="number"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  disabled={isRejected}
                  className="font-semibold tabular-nums"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="merchantAddress">Merchant Address</Label>
                <Input
                  id="merchantAddress"
                  value={merchantAddress}
                  onChange={(e) => setMerchantAddress(e.target.value)}
                  disabled={isRejected}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={isRejected}
                />
              </div>
            </div>

            <div className="mt-4 space-y-1.5">
              <Label htmlFor="notes">Verification Notes</Label>
              <textarea
                id="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isRejected}
                placeholder="Internal notes for audit trail or expense report..."
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
              />
            </div>
          </div>

          {/* Line Items Editor */}
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                Line Items ({lineItems.length})
              </h2>
              {!isRejected && (
                <Button variant="outline" size="sm" onClick={addLineItem}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Item
                </Button>
              )}
            </div>

            {lineItems.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                No line items recorded. Add items if itemized verification is needed.
              </p>
            ) : (
              <div className="space-y-2">
                {lineItems.map((item, idx) => (
                  <div
                    key={item.id ?? `new-${idx}`}
                    className="grid items-center gap-2 rounded-md border border-border bg-muted/20 p-2 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <Input
                        value={item.item_name}
                        onChange={(e) =>
                          updateLineItem(idx, { item_name: e.target.value })
                        }
                        placeholder="Item description"
                        disabled={isRejected}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        type="number"
                        step="0.01"
                        value={item.quantity ?? ""}
                        onChange={(e) =>
                          updateLineItem(idx, {
                            quantity: parseOptionalNumber(e.target.value),
                          })
                        }
                        placeholder="Qty"
                        disabled={isRejected}
                        className="h-8 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        type="number"
                        step="0.01"
                        value={item.unit_price ?? ""}
                        onChange={(e) =>
                          updateLineItem(idx, {
                            unit_price: parseOptionalNumber(e.target.value),
                          })
                        }
                        placeholder="Unit"
                        disabled={isRejected}
                        className="h-8 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        type="number"
                        step="0.01"
                        value={item.total_price ?? ""}
                        onChange={(e) =>
                          updateLineItem(idx, {
                            total_price: parseOptionalNumber(e.target.value),
                          })
                        }
                        placeholder="Total"
                        disabled={isRejected}
                        className="h-8 text-xs tabular-nums"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      {!isRejected && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => removeLineItem(idx)}
                          aria-label="Remove line item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Revision History */}
          {revisions.length > 0 && (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
                <History className="h-4 w-4 text-muted-foreground" />
                Revision History
              </div>
              <div className="space-y-2">
                {revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex items-start justify-between border-b border-border/60 pb-2 text-xs last:border-0 last:pb-0"
                  >
                    <div>
                      <span className="font-medium">
                        Rev {rev.revision_number}
                      </span>{" "}
                      ·{" "}
                      <span className="capitalize">
                        {rev.change_type.replace(/_/g, " ")}
                      </span>
                      {rev.changed_fields.length > 0 && (
                        <span className="text-muted-foreground">
                          {" "}
                          ({rev.changed_fields.join(", ")})
                        </span>
                      )}
                      {rev.reason && (
                        <div className="mt-0.5 text-muted-foreground">
                          Reason: {rev.reason}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 text-muted-foreground">
                      {new Date(rev.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Expense</DialogTitle>
            <DialogDescription>
              Provide a clear reason for rejecting this expense. Rejected
              expenses are excluded from verified totals and reports, and can be
              restored later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rejectReason">Rejection Reason</Label>
            <Input
              id="rejectReason"
              value={rejectReasonInput}
              onChange={(e) => setRejectReasonInput(e.target.value)}
              placeholder="e.g., Personal purchase, unreadable receipt, duplicate claim"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowRejectDialog(false)}
              disabled={rejecting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={rejecting || rejectReasonInput.trim().length < 2}
            >
              {rejecting && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Confirm Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Verified Edit Confirmation Dialog */}
      <Dialog
        open={showVerifiedEditConfirm}
        onOpenChange={setShowVerifiedEditConfirm}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Verified Expense?</DialogTitle>
            <DialogDescription>
              This expense is currently verified. Saving changes will revoke
              its verified status and move it back to Needs Review so the
              updated figures can be re-verified.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowVerifiedEditConfirm(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              onClick={() => saveChanges(true)}
              disabled={saving}
            >
              {saving && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Save &amp; Move to Review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicate Comparison Dialog */}
      <DuplicateComparisonDialog
        current={{
          id: initialExpense.id,
          merchant_name: merchantName || null,
          transaction_date: transactionDate || null,
          receipt_number: receiptNumber || null,
          currency: currency || "INR",
          total_amount: parseOptionalNumber(totalAmount),
          payment_method: paymentMethod || null,
          status,
        }}
        candidate={activeDuplicate}
        open={Boolean(activeDuplicate)}
        onOpenChange={(open) => {
          if (!open) setActiveDuplicate(null);
        }}
        onResolved={() => {
          setActiveDuplicate(null);
          router.refresh();
        }}
      />
    </div>
  );
}
