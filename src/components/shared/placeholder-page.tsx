import Link from "next/link";
import { ArrowLeft, Construction } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";

interface PlaceholderPageProps {
  title: string;
  description: string;
  phase: string;
}

export function PlaceholderPage({
  title,
  description,
  phase,
}: PlaceholderPageProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-xs">
        <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Construction className="size-5" aria-hidden="true" />
        </div>
        <p className="text-xs font-medium uppercase tracking-wider text-primary">
          {phase}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
        <div className="mt-6">
          <Link
            href={APP_CONFIG.routes.home}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to {APP_CONFIG.name}
          </Link>
        </div>
      </div>
    </main>
  );
}
