"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Loader2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { APP_CONFIG } from "@/constants/app";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import { TablePagination } from "@/components/shared/table-pagination";
import type { CategorySummary } from "@/services/categories.service";

export interface ExpenseTableRow {
  id: string;
  receipt_id: string | null;
  merchant_name: string | null;
  transaction_date: string | null;
  currency: string | null;
  total_amount: number | null;
  payment_method: string | null;
  status: string;
  source: string;
  category_name: string;
  warning_count: number;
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

export function ExpenseTable({
  expenses,
  categories,
  page,
  pageSize,
  hasNextPage,
  hasActiveFilters,
  searchParams,
}: {
  expenses: ExpenseTableRow[];
  categories: CategorySummary[];
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  hasActiveFilters: boolean;
  searchParams: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkCategory, setBulkCategory] = useState<string>("");

  const allSelected =
    expenses.length > 0 && expenses.every((e) => selectedIds.includes(e.id));

  function toggleAll() {
    setSelectedIds(allSelected ? [] : expenses.map((e) => e.id));
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleBulkVerify() {
    if (selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/expenses/bulk-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expenseIds: selectedIds,
          confirmedReviewed: true,
        }),
      });
      const json = (await res.json()) as {
        verifiedCount?: number;
        failedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "Bulk verification failed.");
      } else {
        if (json.verifiedCount && json.verifiedCount > 0) {
          toast.success(`${json.verifiedCount} expense(s) verified.`);
        }
        if (json.failedCount && json.failedCount > 0) {
          toast.warning(
            `${json.failedCount} expense(s) require manual review before verification.`
          );
        }
        setSelectedIds([]);
        setVerifyDialogOpen(false);
        router.refresh();
      }
    } catch {
      toast.error("Network error during bulk verification.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkCategory(categoryId: string) {
    if (selectedIds.length === 0 || !categoryId || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/expenses/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expenseIds: selectedIds,
          categoryId,
        }),
      });
      const json = (await res.json()) as { updatedCount?: number; error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Failed to update categories.");
      } else {
        toast.success(`Updated category for ${json.updatedCount ?? 0} expense(s).`);
        setBulkCategory("");
        setSelectedIds([]);
        router.refresh();
      }
    } catch {
      toast.error("Network error updating categories.");
    } finally {
      setBulkBusy(false);
    }
  }

  function handleCreateReportFromSelection() {
    const selectedRows = expenses.filter((e) => selectedIds.includes(e.id));
    if (selectedRows.length === 0) return;

    const unverified = selectedRows.filter((e) => e.status !== "verified");
    const currencies = new Set(
      selectedRows.map((e) => (e.currency || "INR").toUpperCase())
    );

    if (unverified.length > 0) {
      toast.error(
        `${unverified.length} selected expense(s) are not verified. Only verified expenses can be added to a report.`
      );
      return;
    }
    if (currencies.size > 1) {
      toast.error(
        "Selected expenses use multiple currencies. Please select expenses in a single currency."
      );
      return;
    }

    router.push(
      `${APP_CONFIG.routes.reports}/new?expenseIds=${encodeURIComponent(
        selectedRows.map((e) => e.id).join(",")
      )}`
    );
  }

  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title={hasActiveFilters ? "No matching expenses" : "No expenses recorded yet"}
        description={
          hasActiveFilters
            ? "No expenses match your active filters."
            : "Extract uploaded receipts or add an expense manually."
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-accent/60 px-4 py-2.5 text-xs">
          <span className="font-medium text-foreground tabular-nums">
            {selectedIds.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={bulkCategory}
              onValueChange={(val) => {
                if (val) {
                  setBulkCategory(val);
                  handleBulkCategory(val);
                }
              }}
            >
              <SelectTrigger className="h-8 w-44 bg-background text-xs">
                <SelectValue placeholder="Assign category...">
                  {categories.find((cat) => cat.id === bulkCategory)?.name ?? "Assign category..."}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id} className="text-xs">
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleCreateReportFromSelection}
              disabled={bulkBusy}
            >
              <FileSpreadsheet className="size-3.5" aria-hidden="true" />
              Create expense report
            </Button>

            <Button
              type="button"
              size="xs"
              onClick={() => setVerifyDialogOpen(true)}
              disabled={bulkBusy}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              Verify selected
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all expenses on this page"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="size-3.5 rounded border-border accent-primary"
                  />
                </th>
                <th className="px-3 py-3 font-medium">Merchant</th>
                <th className="px-3 py-3 font-medium">Date</th>
                <th className="px-3 py-3 font-medium">Category</th>
                <th className="px-3 py-3 font-medium">Payment</th>
                <th className="px-3 py-3 text-right font-medium">Amount</th>
                <th className="px-3 py-3 text-center font-medium">Source</th>
                <th className="px-3 py-3 text-right font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {expenses.map((item) => {
                const badge = mapExpenseBadge(item.status);
                const checked = selectedIds.includes(item.id);
                return (
                  <tr
                    key={item.id}
                    className={checked ? "bg-accent/30" : "hover:bg-muted/20"}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.merchant_name || "expense"}`}
                        checked={checked}
                        onChange={() => toggleRow(item.id)}
                        className="size-3.5 rounded border-border accent-primary"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`${APP_CONFIG.routes.expenses}/${item.id}`}
                          className="max-w-[190px] truncate font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {item.merchant_name || "Unknown merchant"}
                        </Link>
                        {item.warning_count > 0 ? (
                          <span
                            title={`${item.warning_count} review warning(s)`}
                            className="inline-flex items-center gap-0.5 text-[11px] text-amber-600"
                          >
                            <AlertTriangle className="size-3" aria-hidden="true" />
                            {item.warning_count}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-muted-foreground">
                      {item.transaction_date || "Missing"}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {item.category_name}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {item.payment_method || "—"}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-foreground">
                      {item.total_amount !== null && item.currency ? (
                        <FinancialAmount
                          amount={Number(item.total_amount)}
                          currency={item.currency}
                        />
                      ) : item.total_amount !== null ? (
                        <span className="font-mono tabular-nums">
                          {Number(item.total_amount).toFixed(2)} (No currency)
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Missing</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {item.receipt_id ? (
                        <Link
                          href={`${APP_CONFIG.routes.receipts}/${item.receipt_id}`}
                          className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                        >
                          <FileText className="size-3" aria-hidden="true" />
                          Receipt
                        </Link>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          Manual
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <StatusBadge
                        status={badge.badge}
                        labelOverride={badge.label}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`${APP_CONFIG.routes.expenses}/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                      >
                        Review
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <TablePagination
          basePath={APP_CONFIG.routes.expenses}
          page={page}
          pageSize={pageSize}
          hasNextPage={hasNextPage}
          searchParams={searchParams}
        />
      </div>

      <Dialog open={verifyDialogOpen} onOpenChange={setVerifyDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Verify {selectedIds.length} selected expense(s)?</DialogTitle>
            <DialogDescription>
              Confirm that you have reviewed the selected records. Each expense
              will be validated independently on the server; records with missing
              fields or unresolved duplicates will remain unverified.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVerifyDialogOpen(false)}
              disabled={bulkBusy}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleBulkVerify} disabled={bulkBusy}>
              {bulkBusy ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  Verifying...
                </>
              ) : (
                "Confirm & Verify"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
