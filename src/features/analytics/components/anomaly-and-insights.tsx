"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Lightbulb,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type {
  AnalyticsFilterState,
  DetectedAnomaly,
  FinancialInsight,
} from "../types/analytics.types";

export function FinancialInsightsPanel({
  insights,
  filters,
}: {
  insights: FinancialInsight[];
  filters: AnalyticsFilterState;
}) {
  const [aiSummary, setAiSummary] = useState<{
    source: string;
    summary: string;
  } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  async function generateSummary() {
    if (loadingAi) return;
    setLoadingAi(true);
    try {
      const res = await fetch("/api/analytics/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(filters),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || "Unable to generate summary.");
        return;
      }
      setAiSummary({ source: body.source, summary: body.summary });
    } catch {
      toast.error("Network error generating summary.");
    } finally {
      setLoadingAi(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Explainable Insights</h3>
        </div>
        <Button
          variant="outline"
          size="xs"
          onClick={generateSummary}
          disabled={loadingAi}
        >
          {loadingAi ? (
            <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
          ) : (
            <Sparkles className="mr-1.5 h-3 w-3" />
          )}
          Generate Narrative Summary
        </Button>
      </div>

      {aiSummary && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-950">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
            {aiSummary.source === "gemini"
              ? "AI Summary (Grounded in Computed Aggregates)"
              : "Deterministic Summary"}
          </div>
          <p>{aiSummary.summary}</p>
        </div>
      )}

      {insights.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Insights will appear once verified expense records are available for
          this filter selection.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {insights.map((ins) => (
            <div
              key={ins.id}
              className="flex flex-col justify-between rounded-lg border border-border bg-muted/20 p-3.5 text-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {ins.title}
                  </span>
                  <span className="shrink-0 rounded bg-background px-2 py-0.5 font-mono text-[11px] font-medium">
                    {ins.supportingMetric}
                  </span>
                </div>
                <p className="mt-1.5 text-muted-foreground">{ins.explanation}</p>
              </div>
              {ins.actionHref && ins.actionLabel && (
                <Link
                  href={ins.actionHref}
                  className="mt-2.5 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  {ins.actionLabel}
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AnomalyDetectionPanel({
  anomalies,
}: {
  anomalies: DetectedAnomaly[];
}) {
  const router = useRouter();
  const [busyFp, setBusyFp] = useState<string | null>(null);
  const [showDismissed, setShowDismissed] = useState(false);

  const visible = anomalies.filter((a) =>
    showDismissed ? true : a.status !== "dismissed"
  );

  async function updateStatus(
    anomaly: DetectedAnomaly,
    status: "active" | "reviewed" | "dismissed"
  ) {
    if (busyFp) return;
    setBusyFp(anomaly.fingerprint);
    try {
      const res = await fetch("/api/analytics/insights/acknowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          insightType: anomaly.type,
          entityId: anomaly.entityId,
          insightFingerprint: anomaly.fingerprint,
          status,
          metadata: {
            currentAmount: anomaly.currentAmount,
            baselineAmount: anomaly.baselineAmount,
          },
        }),
      });
      if (!res.ok) {
        toast.error("Could not update anomaly status.");
        return;
      }
      toast.success(
        status === "dismissed"
          ? "Anomaly dismissed."
          : status === "reviewed"
            ? "Marked as reviewed."
            : "Anomaly restored."
      );
      router.refresh();
    } catch {
      toast.error("Network error updating anomaly.");
    } finally {
      setBusyFp(null);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-semibold">
              Statistical Anomaly &amp; Pattern Review
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Median + MAD/IQR outlier checks (requires ≥ 8 comparable historical
            expenses). Patterns are informational, not fraud claims.
          </p>
        </div>
        {anomalies.some((a) => a.status === "dismissed") && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setShowDismissed((v) => !v)}
          >
            {showDismissed ? "Hide dismissed" : "Show dismissed"}
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No statistical outliers or recurring patterns flagged with current
          historical data.
        </p>
      ) : (
        <div className="space-y-2.5">
          {visible.map((a) => (
            <div
              key={a.fingerprint}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-muted/20 p-3.5 text-xs sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground">
                    {a.title}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground">
                    {a.status}
                  </span>
                </div>
                <p className="text-muted-foreground">{a.explanation}</p>
                <p className="text-[11px] text-muted-foreground">
                  Rule: {a.thresholdRule} · {a.suggestedAction}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <Link
                  href={a.drilldownHref}
                  className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-muted"
                >
                  Inspect
                </Link>
                {a.status === "active" ? (
                  <>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => updateStatus(a, "reviewed")}
                      disabled={busyFp === a.fingerprint}
                    >
                      <Check className="mr-1 h-3 w-3" />
                      Reviewed
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => updateStatus(a, "dismissed")}
                      disabled={busyFp === a.fingerprint}
                    >
                      <X className="mr-1 h-3 w-3" />
                      Dismiss
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => updateStatus(a, "active")}
                    disabled={busyFp === a.fingerprint}
                  >
                    Restore
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
