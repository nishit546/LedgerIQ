import {
  BarChart3,
  CheckCircle2,
  CopyCheck,
  FileSpreadsheet,
  Lock,
  ScanSearch,
  Tags,
  Upload,
} from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { StatusBadge } from "@/components/shared/status-badge";
import { FinancialAmount } from "@/components/shared/financial-amount";

const SUPPORTING_CAPABILITIES = [
  {
    icon: Tags,
    title: "Automatic expense categorization",
    description:
      "Maps merchants and line items into standardized categories such as Travel, Meals, Lodging, and Software.",
  },
  {
    icon: CheckCircle2,
    title: "Human-in-the-loop verification",
    description:
      "Review extracted values side-by-side with the source receipt and override any field before approval.",
  },
  {
    icon: FileSpreadsheet,
    title: "PDF and Excel report generation",
    description:
      "Export formatted expense summaries with deterministic totals and itemized breakdowns for finance review.",
  },
  {
    icon: BarChart3,
    title: "Expense analytics",
    description:
      "Inspect category totals, monthly spend trends, and flagged items in a clean visual breakdown.",
  },
  {
    icon: Lock,
    title: "Secure document management",
    description:
      "Store uploaded receipt files and structured expense records inside user-scoped cloud storage.",
  },
] as const;

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="border-b border-border bg-background py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="Planned Capabilities"
            title="Built for accurate, audit-ready expense workflows."
            description="Designed around real financial review needs—from bulk document ingestion to deterministic report exports."
          />
          <span className="inline-flex w-fit items-center rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Roadmap · Phases 03–06
          </span>
        </div>

        {/* Featured Capabilities with Varied Mini-Previews */}
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {/* Capability 1: Bulk receipt processing */}
          <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-6">
            <div>
              <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-primary">
                <Upload className="size-4" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">
                Bulk receipt processing
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Upload multiple image and PDF receipts at once with bounded
                concurrent processing so the interface stays responsive.
              </p>
            </div>
            <div className="mt-5 space-y-2 rounded-lg border border-border bg-background p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-foreground">
                  indigo-6e-2419.pdf
                </span>
                <StatusBadge status="verified" />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-foreground">
                  hotel-scan-04.png
                </span>
                <StatusBadge status="pending" labelOverride="Queued" />
              </div>
            </div>
          </div>

          {/* Capability 2: Intelligent financial data extraction */}
          <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-6">
            <div>
              <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-primary">
                <ScanSearch className="size-4" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">
                Intelligent financial data extraction
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Extracts merchant, transaction date, currency, tax, and total
                amount into validated structured JSON via multimodal AI.
              </p>
            </div>
            <div className="mt-5 rounded-lg border border-border bg-background p-3 font-mono text-[11px] text-foreground">
              <div className="flex justify-between py-0.5">
                <span className="text-muted-foreground">merchant:</span>
                <span>&quot;Blue Tokai Coffee&quot;</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-muted-foreground">date:</span>
                <span>&quot;2026-11-19&quot;</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-muted-foreground">total:</span>
                <span className="text-primary">1280.00 (INR)</span>
              </div>
            </div>
          </div>

          {/* Capability 3: Duplicate receipt detection */}
          <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-6">
            <div>
              <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-primary">
                <CopyCheck className="size-4" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">
                Duplicate receipt detection
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Identifies repeated submissions sharing merchant, date, and
                amount before they reach your final expense report.
              </p>
            </div>
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs dark:border-red-900/60 dark:bg-red-950/30">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  Uber India Systems
                </span>
                <StatusBadge status="duplicate" />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-muted-foreground">
                <span>2026-11-18</span>
                <FinancialAmount amount={645} currency="INR" />
              </div>
            </div>
          </div>
        </div>

        {/* Supporting Capabilities List */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SUPPORTING_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-xl border border-border bg-card p-5"
              >
                <Icon className="size-4 text-primary" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-foreground">
                  {cap.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {cap.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
