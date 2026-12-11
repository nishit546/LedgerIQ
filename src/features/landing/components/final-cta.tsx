import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";

export function FinalCta() {
  return (
    <section className="border-b border-border bg-brand-forest py-16 text-white sm:py-20">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
          Less paperwork. More financial clarity.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-emerald-100/85 sm:text-base">
          Explore the LedgerIQ workspace shell or review the end-to-end receipt
          to expense report workflow as we build toward full AI automation.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={APP_CONFIG.routes.register}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-auto"
          >
            Get started
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-emerald-400/30 bg-white/5 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-auto"
          >
            Explore workflow
          </a>
        </div>
      </div>
    </section>
  );
}
