"use client";

import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function AnalyticsError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="space-y-4">
      <ErrorState
        title="Unable to load financial analytics"
        description="An unexpected error occurred while aggregating your analytics."
      />
      <div className="flex justify-center">
        <Button variant="outline" size="sm" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  );
}
