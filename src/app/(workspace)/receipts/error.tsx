"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";

export default function ReceiptsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Receipts workspace error:", error);
  }, [error]);

  return (
    <div className="py-10">
      <ErrorState
        title="Unable to load receipts"
        description="An unexpected error occurred while loading your receipts workspace."
        action={
          <Button type="button" size="sm" onClick={reset}>
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Try again
          </Button>
        }
      />
    </div>
  );
}
