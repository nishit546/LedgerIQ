import { Clock } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import type {
  ActivityLogItem,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

export function ActivityTimeline({
  activity,
}: {
  activity: SafeSectionResult<ActivityLogItem[]>;
}) {
  const items = activity.data ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-foreground">
          Activity Overview
        </h2>
        <p className="text-xs text-muted-foreground">
          Recent workspace audit events
        </p>
      </div>

      {activity.error ? (
        <ErrorState description={activity.error} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recent activity yet"
          description="Uploads, extractions, verifications, and report events will appear in your audit timeline."
          className="py-8"
        />
      ) : (
        <ol className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 border-b border-border pb-2.5 text-xs last:border-b-0 last:pb-0"
            >
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full bg-primary"
                />
                <span className="font-medium text-foreground">
                  {item.label}
                </span>
              </div>
              <time
                dateTime={item.createdAt}
                className="shrink-0 font-mono text-[11px] text-muted-foreground"
              >
                {item.createdAt.slice(0, 10)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
