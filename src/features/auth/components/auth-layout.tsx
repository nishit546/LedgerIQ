import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, FileSpreadsheet, FileText, ShieldCheck } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Logo } from "@/components/branding/logo";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden flex-col justify-between border-r border-border bg-brand-forest p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div>
          <Link
            href={APP_CONFIG.routes.home}
            className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Logo variant="dark" showTagline />
          </Link>

          <div className="mt-14 max-w-md">
            <h2 className="text-3xl font-semibold tracking-tight text-white">
              {APP_CONFIG.problemStatement}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/85">
              Upload receipts, verify extracted line items, and prepare
              audit-ready expense reports inside your private LedgerIQ
              workspace.
            </p>
          </div>

          {/* Minimal document-to-expense-report visual */}
          <div className="mt-10 rounded-xl border border-emerald-400/20 bg-white/5 p-5">
            <div className="flex items-center justify-between text-xs text-emerald-100/80">
              <span className="flex items-center gap-2 font-medium text-white">
                <FileText className="size-4 text-emerald-300" aria-hidden="true" />
                Receipt Queue
              </span>
              <ArrowRight className="size-3.5 text-emerald-300" aria-hidden="true" />
              <span className="flex items-center gap-2 font-medium text-white">
                <FileSpreadsheet className="size-4 text-emerald-300" aria-hidden="true" />
                Expense Report
              </span>
            </div>

            <div className="mt-4 space-y-2 border-t border-emerald-400/15 pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-emerald-100/80">Merchant &amp; Date</span>
                <span className="font-mono text-emerald-200">Verified</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-emerald-100/80">Currency &amp; Totals</span>
                <span className="font-mono text-emerald-200">Deterministic</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-emerald-100/80">Workspace Access</span>
                <span className="font-mono text-emerald-200">User-scoped RLS</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-100/75">
          <ShieldCheck className="size-4 shrink-0 text-emerald-300" aria-hidden="true" />
          <span>Private financial records isolated per authenticated account.</span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link href={APP_CONFIG.routes.home} className="inline-flex">
              <Logo />
            </Link>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-xs sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
