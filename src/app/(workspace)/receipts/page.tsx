import type { Metadata } from "next";
import { subDays } from "date-fns";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { receiptStatusSchema } from "@/lib/validations/receipt.schema";
import { allowedMimeTypeSchema } from "@/features/receipts/schemas/receipt-upload.schema";
import { getReceiptStatusSummary } from "@/features/dashboard/services/dashboard.service";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { ReceiptsWorkspace } from "@/features/receipts/components/receipts-workspace";

export const metadata: Metadata = {
  title: "Receipts",
  description: "Upload, preview, and manage receipt images and PDFs.",
};

const PAGE_SIZE = 15;

export default async function ReceiptsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    mime?: string;
    date?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  await requireAuthenticatedUser(APP_CONFIG.routes.receipts);
  const [params, supabase] = await Promise.all([
    searchParams,
    tryCreateSupabaseServerClient(),
  ]);

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to manage your receipts."
      />
    );
  }

  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const searchQuery = params.q?.trim() ?? "";

  const statusParsed = receiptStatusSchema.safeParse(params.status);
  const activeStatus = statusParsed.success ? statusParsed.data : undefined;

  const mimeParsed = allowedMimeTypeSchema.safeParse(params.mime);
  const activeMime = mimeParsed.success ? mimeParsed.data : undefined;

  const dateFilter = params.date ?? "all";
  const sort = params.sort ?? "newest";

  let query = supabase
    .from("receipts")
    .select(
      "id, original_filename, mime_type, file_size, file_hash, page_count, status, duplicate_of, uploaded_at, processed_at",
      { count: "exact" }
    )
    .range(offset, offset + PAGE_SIZE);

  if (activeStatus) query = query.eq("status", activeStatus);
  if (activeMime) query = query.eq("mime_type", activeMime);
  if (searchQuery) query = query.ilike("original_filename", `%${searchQuery}%`);

  if (dateFilter === "today") {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    query = query.gte("uploaded_at", startOfToday.toISOString());
  } else if (dateFilter === "7d") {
    query = query.gte("uploaded_at", subDays(new Date(), 7).toISOString());
  } else if (dateFilter === "30d") {
    query = query.gte("uploaded_at", subDays(new Date(), 30).toISOString());
  }

  if (sort === "oldest") {
    query = query.order("uploaded_at", { ascending: true });
  } else if (sort === "largest") {
    query = query.order("file_size", { ascending: false });
  } else if (sort === "name") {
    query = query.order("original_filename", { ascending: true });
  } else {
    query = query.order("uploaded_at", { ascending: false });
  }

  const [listResult, statusSummary] = await Promise.all([
    query,
    getReceiptStatusSummary(supabase),
  ]);

  if (listResult.error) {
    return (
      <ErrorState
        title="Unable to load receipts"
        description="Failed to retrieve your receipt records. Please try again."
      />
    );
  }

  const rows = (listResult.data ?? []).slice(0, PAGE_SIZE);
  const hasNextPage = (listResult.data?.length ?? 0) > PAGE_SIZE;
  const totalCount = listResult.count ?? 0;

  const counts = statusSummary.data;
  const totalAll = counts
    ? Object.values(counts).reduce((sum, n) => sum + n, 0)
    : totalCount;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Receipts"
        description="Upload receipt images and PDFs, verify file integrity, and manage your document queue."
        badge={`${totalAll} total`}
      />

      {counts ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Uploaded</p>
            <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
              {counts.uploaded}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Needs review</p>
            <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
              {counts.needs_review}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Duplicates</p>
            <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
              {counts.duplicate}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Failed</p>
            <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
              {counts.failed}
            </p>
          </div>
        </div>
      ) : null}

      <ReceiptsWorkspace
        receipts={rows}
        page={page}
        pageSize={PAGE_SIZE}
        hasNextPage={hasNextPage}
        initialSearch={searchQuery}
        initialStatus={activeStatus ?? "all"}
        initialMime={activeMime ?? "all"}
        initialDateRange={dateFilter}
        initialSort={sort}
        searchParams={{
          q: searchQuery || undefined,
          status: activeStatus,
          mime: activeMime,
          date: dateFilter !== "all" ? dateFilter : undefined,
          sort: sort !== "newest" ? sort : undefined,
        }}
      />
    </div>
  );
}
