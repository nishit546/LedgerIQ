import {
  Briefcase,
  Building2,
  Calculator,
  User,
  Wallet,
} from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { TARGET_USERS } from "@/features/landing/data/landing-data";

const USER_ICONS = [
  Briefcase,
  User,
  Building2,
  Calculator,
  Wallet,
] as const;

export function UseCases() {
  return (
    <section className="border-b border-border bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Who It Serves"
          title="Built for everyone who handles receipts and expense reports."
          description="Practical workflows tailored to individuals submitting claims and teams reviewing them."
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TARGET_USERS.map((item, index) => {
            const Icon = USER_ICONS[index];
            return (
              <div
                key={item.role}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-6"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-md bg-accent text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {item.role}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                </div>
                <p className="mt-3 border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">
                  {item.example}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
