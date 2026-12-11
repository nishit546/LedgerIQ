import { Check } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { TRUST_PRINCIPLES } from "@/features/landing/data/landing-data";

export function TrustSection() {
  return (
    <section className="border-b border-border bg-surface py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow="Trust & Transparency"
              title="Designed for verifiable financial records, not black-box guesses."
              description="Automation should speed up preparation without hiding how numbers were derived or taking control away from the reviewer."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {TRUST_PRINCIPLES.map((principle) => (
              <div
                key={principle.title}
                className="rounded-xl border border-border bg-background p-5"
              >
                <div className="flex items-center gap-2">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                    <Check className="size-3.5" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-semibold text-foreground">
                    {principle.title}
                  </h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {principle.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
