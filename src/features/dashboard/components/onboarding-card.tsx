import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";

interface OnboardingCardProps {
  totalReceipts: number;
  verifiedCount: number;
  finalizedReports: number;
}

export function OnboardingCard({
  totalReceipts,
  verifiedCount,
  finalizedReports,
}: OnboardingCardProps) {
  const steps = [
    {
      title: "1. Upload your receipts",
      description: "Add receipt images or PDFs to your private workspace queue.",
      completed: totalReceipts > 0,
    },
    {
      title: "2. Extract financial information",
      description: "Structured extraction prepares merchant, date, and totals.",
      completed: totalReceipts > 0 && verifiedCount > 0,
    },
    {
      title: "3. Review and verify expenses",
      description: "Confirm extracted fields and resolve any flagged items.",
      completed: verifiedCount > 0,
    },
    {
      title: "4. Generate your expense report",
      description: "Compile verified expenses into a finalized report.",
      completed: finalizedReports > 0,
    },
  ] as const;

  return (
    <section
      aria-label="Getting started with LedgerIQ"
      className="rounded-xl border border-border bg-card p-6 shadow-2xs"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Get started with your expense workflow
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Your workspace is ready. Progress updates automatically as you add
            receipts and verify records.
          </p>
        </div>
        <Link
          href={APP_CONFIG.routes.receipts}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-brand-forest"
        >
          Go to Receipts
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => (
          <div
            key={step.title}
            className="rounded-lg border border-border bg-background p-4"
          >
            <div className="flex items-center gap-2">
              {step.completed ? (
                <CheckCircle2
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              )}
              <span className="text-xs font-semibold text-foreground">
                {step.title}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {step.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
