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

const STATUS_OPTIONS = [
  { value: "uploaded", label: "Uploaded" },
  { value: "queued", label: "Queued" },
  { value: "processing", label: "Processing" },
  { value: "extracted", label: "Extracted" },
  { value: "needs_review", label: "Needs review" },
  { value: "verified", label: "Verified" },
  { value: "failed", label: "Failed" },
  { value: "duplicate", label: "Duplicate" },
];

const MIME_OPTIONS = [
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/png", label: "PNG" },
  { value: "image/webp", label: "WebP" },
  { value: "application/pdf", label: "PDF" },
];

const DATE_OPTIONS = [
  { value: "all", label: "All dates" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "largest", label: "Largest file" },
  { value: "name", label: "Filename A–Z" },
];

interface ReceiptFiltersProps {
  initialSearch: string;
  initialStatus: string;
  initialMime: string;
  initialDateRange: string;
  initialSort: string;
}

export function ReceiptFilters({
  initialSearch,
  initialStatus,
  initialMime,
  initialDateRange,
  initialSort,
}: ReceiptFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState(initialSearch);

  useEffect(() => {
    const trimmed = searchValue.trim();
    if (trimmed === initialSearch.trim()) return;

    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      if (trimmed) next.set("q", trimmed);
      else next.delete("q");
      next.delete("page");
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchValue, initialSearch, pathname, router, searchParams]);

  function updateParam(key: string, value: string, defaultValue = "all") {
    const next = new URLSearchParams(searchParams.toString());
    if (value && value !== defaultValue) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function clearAll() {
    setSearchValue("");
    router.push(pathname);
  }

  const hasFilters =
    Boolean(initialSearch) ||
    initialStatus !== "all" ||
    initialMime !== "all" ||
    initialDateRange !== "all" ||
    initialSort !== "newest";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:flex-row lg:flex-wrap lg:items-center">
      <div className="relative min-w-[200px] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Search receipts by filename"
          placeholder="Search by filename..."
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          className="h-9 bg-background pl-9 text-xs"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
        <Select
          value={initialStatus}
          onValueChange={(val) => {
            if (val) updateParam("status", val);
          }}
        >
          <SelectTrigger aria-label="Filter by status" className="h-9 bg-background text-xs sm:w-36">
            <SelectValue placeholder="All statuses">
              {STATUS_OPTIONS.find((opt) => opt.value === initialStatus)?.label ?? "All statuses"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">All statuses</SelectItem>
            {STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value} className="text-xs">
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={initialMime}
          onValueChange={(val) => {
            if (val) updateParam("mime", val);
          }}
        >
          <SelectTrigger aria-label="Filter by file type" className="h-9 bg-background text-xs sm:w-28">
            <SelectValue placeholder="All types">
              {MIME_OPTIONS.find((opt) => opt.value === initialMime)?.label ?? "All types"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">All types</SelectItem>
            {MIME_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value} className="text-xs">
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={initialDateRange}
          onValueChange={(val) => {
            if (val) updateParam("date", val);
          }}
        >
          <SelectTrigger aria-label="Filter by upload date" className="h-9 bg-background text-xs sm:w-32">
            <SelectValue placeholder="All dates">
              {DATE_OPTIONS.find((opt) => opt.value === initialDateRange)?.label ?? "All dates"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {DATE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value} className="text-xs">
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={initialSort}
          onValueChange={(val) => {
            if (val) updateParam("sort", val, "newest");
          }}
        >
          <SelectTrigger aria-label="Sort receipts" className="h-9 bg-background text-xs sm:w-36">
            <SelectValue placeholder="Sort by">
              {SORT_OPTIONS.find((opt) => opt.value === initialSort)?.label ?? "Sort by"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value} className="text-xs">
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearAll}
            className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  );
}
