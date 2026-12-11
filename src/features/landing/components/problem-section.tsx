import {
  Clock,
  Copy,
  FileWarning,
  FolderOpen,
  Keyboard,
} from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { PROBLEM_ITEMS } from "@/features/landing/data/landing-data";

const PROBLEM_ICONS = [
  FolderOpen,
  Keyboard,
  FileWarning,
  Copy,
  Clock,
] as const;

export function ProblemSection() {
  return (
    <section className="border-b border-border bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow="The Problem"
              title="Manual receipt tracking breaks down as volume grows."
              description="Whether you submit monthly travel claims or reconcile company spend, handling receipts by hand introduces friction at every step."
            />
          </div>

          <div className="divide-y divide-border rounded-xl border border-border bg-card lg:col-span-7">
            {PROBLEM_ITEMS.map((item, index) => {
              const Icon = PROBLEM_ICONS[index];
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-4 p-5 first:rounded-t-xl last:rounded-b-xl"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
