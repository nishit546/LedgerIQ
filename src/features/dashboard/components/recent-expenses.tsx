import Link from "next/link";
import { ArrowRight, Wallet } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import type {
  DashboardExpenseItem,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

function mapExpenseStatus(
  status: DashboardExpenseItem["status"]
): { badge: ExpenseStatus; label: string } {
  switch (status) {
    case "verified":
      return { badge: "verified", label: "Verified" };
    case "needs_review":
      return { badge: "needs_review", label: "Needs review" };
    case "rejected":
      return { badge: "flagged", label: "Rejected" };
    case "draft":
    default:
      return { badge: "pending", label: "Draft" };
  }
}

export function RecentExpenses({
  expenses,
}: {
  expenses: SafeSectionResult<DashboardExpenseItem[]>;
}) {
  const items = expenses.data ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Recent Expenses
          </h2>
          <p className="text-xs text-muted-foreground">
            Latest extracted and verified transactions
          </p>
        </div>
        <Link
          href={APP_CONFIG.routes.expenses}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          View all expenses
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {expenses.error ? (
        <ErrorState description={expenses.error} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No expenses recorded yet"
          description="Extracted and verified expenses will appear here."
          className="py-8"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] text-muted-foreground">
                <th className="pb-2 pr-3 font-medium">Merchant</th>
                <th className="pb-2 pr-3 font-medium">Category</th>
                <th className="pb-2 pr-3 font-medium">Date</th>
                <th className="pb-2 pr-3 text-right font-medium">Amount</th>
                <th className="pb-2 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => {
                const badge = mapExpenseStatus(item.status);
                return (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3 font-medium text-foreground">
                      <span className="block max-w-[160px] truncate">
                        {item.merchantName || "Unknown merchant"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">
                      {item.categoryName}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-muted-foreground">
                      {item.transactionDate || "Missing"}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-foreground">
                      {item.totalAmount !== null ? (
                        <FinancialAmount
                          amount={item.totalAmount}
                          currency={item.currency}
                        />
                      ) : (
                        <span className="text-muted-foreground">
                          Unavailable
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <StatusBadge
                        status={badge.badge}
                        labelOverride={badge.label}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
