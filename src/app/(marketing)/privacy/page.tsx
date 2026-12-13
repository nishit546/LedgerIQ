import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Logo } from "@/components/branding/logo";
import { Footer } from "@/features/landing/components/footer";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How LedgerIQ collects, processes, stores, and protects your account and financial document data.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPolicyPage() {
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
              Privacy Policy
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
                1. Overview
              </h2>
              <p>
                LedgerIQ (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;the
                Application&rdquo;) is an AI-powered expense automation and
                financial reporting platform. This Privacy Policy explains what
                information we collect, how it is processed, where it is stored,
                and what controls you have over your data.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                2. Information We Collect
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-foreground">
                    Google Sign-In &amp; Account Information:
                  </strong>{" "}
                  When you sign in with Google OAuth or register with email and
                  password, we receive and store your email address, full name,
                  and profile picture URL (when provided by Google) to create and
                  maintain your user profile.
                </li>
                <li>
                  <strong className="text-foreground">
                    Uploaded Receipts &amp; Financial Records:
                  </strong>{" "}
                  Images (JPEG, PNG, WebP) and PDFs you upload, along with
                  extracted or manually entered merchant names, transaction
                  dates, line items, taxes, payment methods, categories, notes,
                  and generated expense reports.
                </li>
                <li>
                  <strong className="text-foreground">
                    Operational &amp; Security Metadata:
                  </strong>{" "}
                  Authentication session cookies, file SHA-256 hashes for exact
                  duplicate detection, processing job statuses, and user-scoped
                  activity logs.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                3. How We Use Your Information
              </h2>
              <p>Your information is used strictly to provide LedgerIQ&apos;s core features:</p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Authenticating your session and isolating your workspace.</li>
                <li>Storing and previewing your uploaded receipt documents.</li>
                <li>
                  Extracting structured financial fields from receipts,
                  categorizing expenses, checking arithmetic consistency, and
                  detecting potential duplicate transactions.
                </li>
                <li>
                  Generating immutable expense reports (PDF, Excel, CSV) and
                  computing your verified spending analytics.
                </li>
              </ul>
              <p>
                We do not sell your personal information or financial documents,
                and we do not use your private receipts for advertising.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                4. Third-Party Service Providers
              </h2>
              <p>
                LedgerIQ relies on the following infrastructure and AI providers
                to operate:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-foreground">Supabase:</strong>{" "}
                  Provides authentication, PostgreSQL database hosting, and
                  private file storage for uploaded receipts and generated
                  reports.
                </li>
                <li>
                  <strong className="text-foreground">
                    Google Gemini API:
                  </strong>{" "}
                  Used server-side when you trigger receipt extraction (to parse
                  receipt images/PDFs into structured JSON) or optionally request
                  a narrative analytics summary from precomputed aggregates.
                </li>
                <li>
                  <strong className="text-foreground">Vercel:</strong> Hosts
                  the Next.js web application and server-side route handlers.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                5. Data Security &amp; Access Controls
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  All private database tables enforce PostgreSQL Row Level
                  Security (RLS) scoped to your authenticated user ID.
                </li>
                <li>
                  Uploaded receipts and generated report exports are stored in
                  private Supabase Storage buckets accessible only via
                  owner-authorized, short-lived signed URLs or authenticated
                  downloads.
                </li>
                <li>
                  API credentials (such as the Gemini API key) remain strictly
                  server-side and are never exposed to the browser.
                </li>
                <li>
                  All traffic is served over HTTPS with Content Security Policy,
                  frame protection, and rate limiting on upload and extraction
                  endpoints.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                6. Data Retention &amp; Deletion
              </h2>
              <p>
                Your account profile, receipts, expenses, and reports remain
                stored in your workspace until you delete them or request
                account deletion. Within the application, you can delete
                eligible receipts (unlinked to verified expenses or reports) and
                draft reports at any time, which removes the corresponding
                database records and private storage files. Finalized reports
                are preserved as immutable historical snapshots unless archived
                or removed through an account deletion request.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                7. Your Rights &amp; Contact Information
              </h2>
              <p>
                You may review, edit, export (PDF, Excel, CSV), or delete your
                eligible records directly within LedgerIQ. To request full
                account and data deletion, or to ask questions about this
                Privacy Policy, contact the project maintainer at{" "}
                <a
                  href="mailto:nishit.g.doshi.cg@gmail.com"
                  className="font-medium text-primary hover:underline"
                >
                  nishit.g.doshi.cg@gmail.com
                </a>{" "}
                or via the{" "}
                <a
                  href="https://github.com/nishit546/LedgerIQ"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  LedgerIQ GitHub repository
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
