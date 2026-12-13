import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Logo } from "@/components/branding/logo";
import { Footer } from "@/features/landing/components/footer";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing the use of LedgerIQ's receipt extraction, expense verification, reporting, and analytics platform.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsOfServicePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href={APP_CONFIG.routes.home} aria-label="LedgerIQ Home">
            <Logo />
          </Link>
          <Link
            href={APP_CONFIG.routes.home}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-xl border border-border bg-card p-6 shadow-2xs sm:p-10">
          <div className="border-b border-border pb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Legal
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Terms of Service
            </h1>
            <p className="mt-2 text-xs text-muted-foreground">
              Effective Date: December 13, 2026 · Application:{" "}
              <span className="font-medium text-foreground">
                https://ledger-iq-kappa.vercel.app
              </span>
            </p>
          </div>

          <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                1. Purpose &amp; Acceptance
              </h2>
              <p>
                By accessing or using LedgerIQ, you agree to these Terms of
                Service. LedgerIQ provides tools to upload receipt images and
                PDFs, extract structured financial information, verify expense
                records, detect potential duplicates, generate downloadable
                expense reports, and view spending analytics.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                2. User Responsibilities &amp; Acceptable Use
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  You are responsible for maintaining the confidentiality of your
                  account credentials and all activity under your account.
                </li>
                <li>
                  You must only upload documents that you are authorized to
                  process and store.
                </li>
                <li>
                  You agree not to upload malicious files, attempt prompt
                  injection attacks, bypass authentication or Row Level Security
                  controls, or abuse automated upload and AI extraction limits.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                3. AI Extraction Limitations &amp; Human Verification
              </h2>
              <p>
                LedgerIQ uses the Google Gemini API and document parsing tools
                to assist with extracting data from receipts. Automated AI
                extraction can misread low-quality scans, omit fields, or
                misclassify categories.{" "}
                <strong className="text-foreground">
                  You are solely responsible for reviewing and verifying all
                  extracted amounts, dates, currencies, and tax figures against
                  the original receipt before verifying expenses or finalizing
                  reports.
                </strong>
              </p>
              <p>
                LedgerIQ is an expense organization and reporting tool. It does
                not provide legal, accounting, audit, or tax filing advice, and
                generated reports are user-verified summaries rather than
                audited or statutory tax filings.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                4. Intellectual Property
              </h2>
              <p>
                You retain all ownership rights to the receipt documents,
                expense records, and reports you upload or create in LedgerIQ.
                LedgerIQ retains all rights to the application software, user
                interface, and branding.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                5. Service Availability &amp; Limitation of Liability
              </h2>
              <p>
                LedgerIQ is provided on an &ldquo;as is&rdquo; and &ldquo;as
                available&rdquo; basis without warranties of uninterrupted
                availability or error-free AI extraction. To the maximum extent
                permitted by applicable law, LedgerIQ and its contributors shall
                not be liable for indirect, incidental, or consequential damages,
                or for financial or tax decisions made from unverified or
                inaccurate records.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                6. Account Termination
              </h2>
              <p>
                You may stop using LedgerIQ at any time or request deletion of
                your account. We reserve the right to suspend or terminate
                accounts that violate these Terms or attempt to compromise
                application security.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                7. Contact Information
              </h2>
              <p>
                For questions regarding these Terms of Service, contact{" "}
                <a
                  href="mailto:nishit.g.doshi.cg@gmail.com"
                  className="font-medium text-primary hover:underline"
                >
                  nishit.g.doshi.cg@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
