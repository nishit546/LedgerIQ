import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-xs">
        <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <FileQuestion className="size-5" aria-hidden="true" />
        </div>
        <p className="text-xs font-medium uppercase tracking-wider text-primary">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page you are looking for does not exist or has not been created
          yet.
        </p>
        <div className="mt-6">
          <Link
            href={APP_CONFIG.routes.home}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Return to {APP_CONFIG.name}
          </Link>
        </div>
      </div>
    </main>
  );
}
