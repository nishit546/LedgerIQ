"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FinancialAmount } from "@/components/shared/financial-amount";
import type { DuplicateCandidateView } from "@/features/expenses/services/duplicate-detection.service";

interface CurrentExpenseSnapshot {
  id: string;
  merchant_name: string | null;
  transaction_date: string | null;
  receipt_number: string | null;
  currency: string | null;
  total_amount: number | null;
  payment_method: string | null;
  status: string;
}

export function DuplicateComparisonDialog({
  current,
  candidate,
  open,
  onOpenChange,
  onResolved,
}: {
  current: CurrentExpenseSnapshot;
  candidate: DuplicateCandidateView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onResolved: () => void;
}) {
  const [busy, setBusy] = useState(false);

  if (!candidate) return null;
  const other = candidate.otherExpense;

  async function resolve(
    action: "keep_both" | "mark_current_duplicate" | "mark_candidate_duplicate"
  ) {
    if (!candidate || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/expenses/${current.id}/duplicates/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId: candidate.id,
          action,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Unable to resolve duplicate.");
        setBusy(false);
        return;
      }
      toast.success(
        action === "keep_both"
          ? "Kept both expenses."
          : "Marked duplicate and excluded from verified totals."
      );
      setBusy(false);
      onOpenChange(false);
      onResolved();
    } catch {
      toast.error("Network error resolving duplicate.");
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Compare Potential Duplicate</DialogTitle>
          <DialogDescription>
            Signals matched:{" "}
            {candidate.matching_signals
              .map((s) => s.replaceAll("_", " "))
              .join(", ")}{" "}
            (heuristic score {candidate.similarity_score}/100).
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { title: "Current Expense", data: current },
            { title: "Existing Candidate", data: other },
          ].map((col) => (
            <div
              key={col.title}
              className="space-y-2 rounded-lg border border-border bg-background p-4 text-xs"
            >
              <p className="font-semibold text-foreground">{col.title}</p>
              <dl className="space-y-1.5">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Merchant</dt>
                  <dd className="font-medium text-foreground">
                    {col.data.merchant_name || "Missing"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Date</dt>
                  <dd className="font-mono text-foreground">
                    {col.data.transaction_date || "Missing"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Receipt #</dt>
                  <dd className="font-mono text-foreground">
                    {col.data.receipt_number || "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Amount</dt>
                  <dd className="font-semibold text-foreground">
                    {col.data.total_amount !== null && col.data.currency ? (
                      <FinancialAmount
                        amount={col.data.total_amount}
                        currency={col.data.currency}
                      />
                    ) : (
                      "Missing"
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="font-mono text-foreground">{col.data.status}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => resolve("keep_both")}
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
            Keep both expenses
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => resolve("mark_current_duplicate")}
          >
            Mark current as duplicate
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => resolve("mark_candidate_duplicate")}
          >
            Mark candidate as duplicate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
