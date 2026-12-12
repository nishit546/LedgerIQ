import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { listCategories } from "@/services/categories.service";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { ManualExpenseForm } from "@/features/expenses/components/manual-expense-form";

export const metadata: Metadata = {
  title: "New Expense",
  description: "Record a manual expense entry in LedgerIQ.",
};

export default async function NewExpensePage() {
  await requireAuthenticatedUser(`${APP_CONFIG.routes.expenses}/new`);

  const [profileData, supabase] = await Promise.all([
    getCurrentUserProfile(),
    tryCreateSupabaseServerClient(),
  ]);

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to create expenses."
      />
    );
  }

  const categories = await listCategories(supabase);
  const defaultCurrency = profileData?.profile?.preferred_currency ?? "INR";

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Manual Expense"
        description="Create an expense record directly without uploading a receipt."
        actions={
          <Link
            href={APP_CONFIG.routes.expenses}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Expenses
          </Link>
        }
      />

      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-6">
        <ManualExpenseForm
          categories={categories}
          defaultCurrency={defaultCurrency}
        />
      </div>
    </div>
  );
}
