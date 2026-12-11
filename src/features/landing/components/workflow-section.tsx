import {
  CheckSquare,
  FileOutput,
  FolderTree,
  ScanText,
  UploadCloud,
} from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { WORKFLOW_STEPS } from "@/features/landing/data/landing-data";

const WORKFLOW_ICONS = [
  UploadCloud,
  ScanText,
  FolderTree,
  CheckSquare,
  FileOutput,
] as const;

export function WorkflowSection() {
  return (
    <section
      id="how-it-works"
      className="border-b border-border bg-surface py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="How LedgerIQ Works"
          title="Five structured steps from raw receipt to finished report."
          description="Every step is designed to keep human reviewers in control while eliminating repetitive manual entry."
          align="center"
        />

        <ol className="relative mt-12 grid gap-6 lg:grid-cols-5 lg:gap-4">
          {WORKFLOW_STEPS.map((item, index) => {
            const Icon = WORKFLOW_ICONS[index];
            const isLast = index === WORKFLOW_STEPS.length - 1;

            return (
              <li
                key={item.step}
                className="relative flex gap-4 lg:flex-col lg:gap-0"
              >
                {/* Vertical connector on mobile */}
                {!isLast ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-11 left-5 h-[calc(100%-1rem)] w-px bg-border lg:hidden"
                  />
                ) : null}

                {/* Horizontal connector on desktop */}
                {!isLast ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-5 left-12 hidden h-px w-[calc(100%-2.5rem)] bg-border lg:block"
                  />
                ) : null}

                <div className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary shadow-2xs">
                  <Icon className="size-4" aria-hidden="true" />
                </div>

                <div className="pb-2 lg:mt-4 lg:pr-2">
                  <span className="font-mono text-xs font-semibold text-primary">
                    Step {item.step}
                  </span>
                  <h3 className="mt-1 text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
