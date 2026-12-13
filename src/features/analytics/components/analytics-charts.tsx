"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDisplayMoney } from "@/features/reports/utils/report-formatting";
import type {
  CategoryAnalyticsRow,
  SpendingTrendPoint,
} from "../types/analytics.types";

export function SpendingTrendChart({
  data,
  currency,
}: {
  data: SpendingTrendPoint[];
  currency: string;
}) {
  const [chartMode, setChartMode] = useState<"bar" | "area">("bar");

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Spending Trend</h3>
          <p className="text-xs text-muted-foreground">
            Net verified spending per period ({currency})
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-border p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setChartMode("bar")}
            className={`rounded px-2 py-1 ${
              chartMode === "bar"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            }`}
          >
            Bar
          </button>
          <button
            type="button"
            onClick={() => setChartMode("area")}
            className={`rounded px-2 py-1 ${
              chartMode === "area"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            }`}
          >
            Area
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
          No verified spending in the selected period.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === "bar" ? (
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) => [
                    formatDisplayMoney(Number(value ?? 0), currency),
                    "Net Spending",
                  ]}
                />
                <Bar
                  dataKey="netSpending"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            ) : (
              <AreaChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) => [
                    formatDisplayMoney(Number(value ?? 0), currency),
                    "Net Spending",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="netSpending"
                  stroke="#059669"
                  fill="#059669"
                  fillOpacity={0.15}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function CategoryBarChart({
  categories,
  currency,
}: {
  categories: CategoryAnalyticsRow[];
  currency: string;
}) {
  const top = categories.slice(0, 10);

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold">Category Distribution</h3>
        <p className="text-xs text-muted-foreground">
          Net verified spending by category ({currency})
        </p>
      </div>

      {top.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
          No category data available.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={top} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="categoryName"
                width={110}
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                formatter={(value) => [
                  formatDisplayMoney(Number(value ?? 0), currency),
                  "Net Spending",
                ]}
              />
              <Bar dataKey="netSpending" radius={[0, 4, 4, 0]}>
                {top.map((entry) => (
                  <Cell
                    key={entry.categoryName}
                    fill={entry.categoryColor || "#059669"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
