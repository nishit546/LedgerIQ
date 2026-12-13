"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Calendar, Coins } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DateRangePreset } from "@/features/dashboard/types/dashboard.types";

const DATE_PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
  { value: "all_time", label: "All time" },
  { value: "custom", label: "Custom range" },
];

interface DashboardFiltersProps {
  range: DateRangePreset;
  from?: string;
  to?: string;
  currency: string;
  availableCurrencies: string[];
  activeRangeLabel: string;
}

export function DashboardFilters({
  range,
  from,
  to,
  currency,
  availableCurrencies,
  activeRangeLabel,
}: DashboardFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [customFrom, setCustomFrom] = useState(from ?? "");
  const [customTo, setCustomTo] = useState(to ?? "");

  function updateParams(updates: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    });
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Calendar className="size-3.5 text-primary" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Period:</span>
        </div>
        <Select
          value={range}
          onValueChange={(value) => {
            if (!value) return;
            if (value === "custom") {
              updateParams({
                range: "custom",
                from: customFrom || undefined,
                to: customTo || undefined,
              });
            } else {
              updateParams({
                range: value,
                from: undefined,
                to: undefined,
              });
            }
          }}
        >
          <SelectTrigger
            aria-label="Select date range"
            className="h-9 w-[160px] bg-background text-xs font-medium"
          >
            <SelectValue placeholder="Date range">
              {DATE_PRESETS.find((p) => p.value === range)?.label ?? "This month"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {DATE_PRESETS.map((preset) => (
              <SelectItem key={preset.value} value={preset.value} className="text-xs">
                {preset.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {range === "custom" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              aria-label="Start date"
              value={customFrom}
              onChange={(e) => {
                const val = e.target.value;
                setCustomFrom(val);
                if (val && customTo && customTo >= val) {
                  updateParams({ range: "custom", from: val, to: customTo });
                }
              }}
              className="h-9 w-36 bg-background font-mono text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              aria-label="End date"
              value={customTo}
              onChange={(e) => {
                const val = e.target.value;
                setCustomTo(val);
                if (customFrom && val && val >= customFrom) {
                  updateParams({ range: "custom", from: customFrom, to: val });
                }
              }}
              className="h-9 w-36 bg-background font-mono text-xs"
            />
          </div>
        ) : null}

        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:ml-2">
          <Coins className="size-3.5 text-primary" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Currency:</span>
        </div>
        <Select
          value={currency}
          onValueChange={(val) => {
            if (val) updateParams({ currency: val });
          }}
        >
          <SelectTrigger
            aria-label="Select currency"
            className="h-9 w-24 bg-background font-mono text-xs font-medium"
          >
            <SelectValue placeholder="INR" />
          </SelectTrigger>
          <SelectContent>
            {availableCurrencies.map((code) => (
              <SelectItem key={code} value={code} className="font-mono text-xs">
                {code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p className="text-xs text-muted-foreground">
        Showing <span className="font-medium text-foreground">{activeRangeLabel}</span> ·{" "}
        <span className="font-mono font-medium text-foreground">{currency}</span>
      </p>
    </div>
  );
}
