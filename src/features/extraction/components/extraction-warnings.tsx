import { AlertCircle, AlertTriangle, Info } from "lucide-react";
import type { ValidationFlag } from "@/features/extraction/types/extraction.types";

export function ExtractionWarnings({
  flags,
}: {
  flags: ValidationFlag[];
}) {
  if (flags.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2" aria-label="Extraction validation notices">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Validation &amp; Missing Field Flags ({flags.length})
      </p>
      <ul className="space-y-1.5">
        {flags.map((flag, idx) => {
          const Icon =
            flag.severity === "error"
              ? AlertCircle
              : flag.severity === "warning"
                ? AlertTriangle
                : Info;

          const classes =
            flag.severity === "error"
              ? "border-red-200 bg-red-50/70 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              : flag.severity === "warning"
                ? "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                : "border-border bg-background text-muted-foreground";

          return (
            <li
              key={`${flag.code}-${idx}`}
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${classes}`}
            >
              <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{flag.message}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
