"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export interface FilterOption {
  value: string;
  label: string;
}

interface WorkspaceFilterBarProps {
  searchPlaceholder?: string;
  initialSearch?: string;
  statusOptions?: FilterOption[];
  initialStatus?: string;
  categoryOptions?: FilterOption[];
  initialCategory?: string;
  currencyOptions?: string[];
  initialCurrency?: string;
}

export function WorkspaceFilterBar({
  searchPlaceholder = "Search...",
  initialSearch = "",
  statusOptions,
  initialStatus = "all",
  categoryOptions,
  initialCategory = "all",
  currencyOptions,
  initialCurrency = "all",
}: WorkspaceFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [searchValue, setSearchValue] = useState(initialSearch);

  useEffect(() => {
    const trimmed = searchValue.trim();
    if (trimmed === initialSearch.trim()) return;

    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      if (trimmed) {
        next.set("q", trimmed);
      } else {
        next.delete("q");
      }
      next.delete("page");
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchValue, initialSearch, pathname, router, searchParams]);

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (value && value !== "all") {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function clearFilters() {
    setSearchValue("");
    router.push(pathname);
  }

  const hasActiveFilters =
    Boolean(initialSearch) ||
    initialStatus !== "all" ||
    initialCategory !== "all" ||
    initialCurrency !== "all";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative min-w-[200px] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          className="h-9 bg-background pl-9 text-xs"
        />
      </div>

      {statusOptions ? (
        <Select
          value={initialStatus}
          onValueChange={(val) => {
            if (val) updateParam("status", val);
          }}
        >
          <SelectTrigger
            aria-label="Filter by status"
            className="h-9 w-full bg-background text-xs sm:w-40"
          >
            <SelectValue placeholder="All statuses">
              {initialStatus === "all"
                ? "All statuses"
                : statusOptions.find((o) => o.value === initialStatus)?.label ??
                  initialStatus}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">
              All statuses
            </SelectItem>
            {statusOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {categoryOptions ? (
        <Select
          value={initialCategory}
          onValueChange={(val) => {
            if (val) updateParam("category", val);
          }}
        >
          <SelectTrigger
            aria-label="Filter by category"
            className="h-9 w-full bg-background text-xs sm:w-44"
          >
            <SelectValue placeholder="All categories">
              {initialCategory === "all"
                ? "All categories"
                : categoryOptions.find((o) => o.value === initialCategory)
                    ?.label ?? "Category"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">
              All categories
            </SelectItem>
            {categoryOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {currencyOptions ? (
        <Select
          value={initialCurrency}
          onValueChange={(val) => {
            if (val) updateParam("currency", val);
          }}
        >
          <SelectTrigger
            aria-label="Filter by currency"
            className="h-9 w-full bg-background font-mono text-xs sm:w-28"
          >
            <SelectValue placeholder="Currency">
              {initialCurrency === "all" ? "All" : initialCurrency}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">
              All
            </SelectItem>
            {currencyOptions.map((code) => (
              <SelectItem key={code} value={code} className="font-mono text-xs">
                {code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {hasActiveFilters ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
          Clear
        </Button>
      ) : null}
    </div>
  );
}
