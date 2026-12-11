import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface TablePaginationProps {
  basePath: string;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  searchParams?: Record<string, string | undefined>;
}

function buildPageHref(
  basePath: string,
  targetPage: number,
  searchParams?: Record<string, string | undefined>
): string {
  const params = new URLSearchParams();
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      if (value && key !== "page") {
        params.set(key, value);
      }
    });
  }
  if (targetPage > 1) {
    params.set("page", String(targetPage));
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function TablePagination({
  basePath,
  page,
  pageSize,
  hasNextPage,
  searchParams,
}: TablePaginationProps) {
  const hasPrevPage = page > 1;
  if (!hasPrevPage && !hasNextPage) {
    return null;
  }

  return (
    <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
      <span className="tabular-nums">
        Page {page} · {pageSize} per page
      </span>
      <div className="flex items-center gap-2">
        <Link
          href={buildPageHref(basePath, Math.max(1, page - 1), searchParams)}
          aria-disabled={!hasPrevPage}
          tabIndex={hasPrevPage ? undefined : -1}
          className={cn(
            "inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 font-medium text-foreground transition-colors hover:bg-muted",
            !hasPrevPage && "pointer-events-none opacity-45"
          )}
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          Previous
        </Link>
        <Link
          href={buildPageHref(basePath, page + 1, searchParams)}
          aria-disabled={!hasNextPage}
          tabIndex={hasNextPage ? undefined : -1}
          className={cn(
            "inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 font-medium text-foreground transition-colors hover:bg-muted",
            !hasNextPage && "pointer-events-none opacity-45"
          )}
        >
          Next
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
