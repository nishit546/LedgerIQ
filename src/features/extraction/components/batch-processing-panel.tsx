"use client";

import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BatchProcessingPanelProps {
  eligibleIds: string[];
  selectedEligibleIds: string[];
  isBatchRunning: boolean;
  onProcessEligible: () => void;
  onProcessSelected: () => void;
}

export function BatchProcessingPanel({
  eligibleIds,
  selectedEligibleIds,
  isBatchRunning,
  onProcessEligible,
  onProcessSelected,
}: BatchProcessingPanelProps) {
  if (eligibleIds.length === 0 && selectedEligibleIds.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-foreground">
            AI Receipt Extraction
          </h3>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {eligibleIds.length} eligible{" "}
          {eligibleIds.length === 1 ? "receipt" : "receipts"} ready for
          extraction. Receipt content is sent to your configured AI provider for
          structured field parsing.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {selectedEligibleIds.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBatchRunning}
            onClick={onProcessSelected}
          >
            Extract selected ({selectedEligibleIds.length})
          </Button>
        ) : null}

        {eligibleIds.length > 0 ? (
          <Button
            type="button"
            size="sm"
            disabled={isBatchRunning}
            onClick={onProcessEligible}
          >
            {isBatchRunning ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Extracting...
              </>
            ) : (
              <>
                <Sparkles className="size-3.5" aria-hidden="true" />
                Extract all eligible ({eligibleIds.length})
              </>
            )}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
