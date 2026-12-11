"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ExpenseTrendPoint } from "@/features/dashboard/types/dashboard.types";

interface ExpenseTrendChartProps {
  data: ExpenseTrendPoint[];
  currency: string;
}

function formatCurrencyCompact(value: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCurrencyFull(value: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function ExpenseTrendChart({ data, currency }: ExpenseTrendChartProps) {
  return (
    <div className="h-64 w-full" role="img" aria-label={`Verified expense trend chart in ${currency}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "#64748B" }}
            minTickGap={20}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={64}
            tick={{ fontSize: 11, fill: "#64748B" }}
            tickFormatter={(val: number) => formatCurrencyCompact(val, currency)}
          />
          <Tooltip
            cursor={{ fill: "#F1F5F9" }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0].payload as ExpenseTrendPoint;
              return (
                <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-sm">
                  <p className="font-medium text-foreground">{point.date}</p>
                  <p className="mt-1 font-mono font-semibold text-primary tabular-nums">
                    {formatCurrencyFull(point.amount, currency)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {point.count} verified {point.count === 1 ? "expense" : "expenses"}
                  </p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="amount"
            fill="#059669"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
