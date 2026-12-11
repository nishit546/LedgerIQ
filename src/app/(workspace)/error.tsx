"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Workspace error boundary caught:", error);
  }, [error]);

  return (
    <div className="py-10">
      <ErrorState
        title="Unable to load workspace view"
        description="Something went wrong while loading this workspace section. Your data is safe—try refreshing or returning to the overview."
        action={
          <div className="flex items-center gap-3">
            <Button type="button" size="sm" onClick={reset}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Try again
            </Button>
            <Link
              href={APP_CONFIG.routes.dashboard}
              className="inline-flex h-8 items-center rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              Overview
            </Link>
          </div>
        }
      />
    </div>
  );
}
