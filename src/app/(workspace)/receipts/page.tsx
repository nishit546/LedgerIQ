import type { Metadata } from "next";
import { FileText, Receipt, UploadCloud } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { receiptStatusSchema } from "@/lib/validations/receipt.schema";
import { PageHeader } from "@/components/shared/page-header";
import { WorkspaceFilterBar } from "@/components/shared/workspace-filter-bar";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";

export const metadata: Metadata = {
  title: "Receipts",
  description: "Manage uploaded receipt images and PDF documents.",
};

const PAGE_SIZE = 15;

const RECEIPT_STATUS_OPTIONS = [
  { value: "uploaded", label: "Uploaded" },
  { value: "queued", label: "Queued" },
  { value: "processing", label: "Processing" },
  { value: "extracted", label: "Extracted" },
  { value: "needs_review", label: "Needs review" },
  { value: "verified", label: "Verified" },
  { value: "failed", label: "Failed" },
  { value: "duplicate", label: "Duplicate" },
];

function mapReceiptBadge(status: string): { badge: ExpenseStatus; label: string } {
  switch (status) {
    case "verified":
      return { badge: "verified", label: "Verified" };
    case "extracted":
      return { badge: "verified", label: "Extracted" };
    case "needs_review":
      return { badge: "needs_review", label: "Needs review" };
    case "failed":
      return { badge: "flagged", label: "Failed" };
    case "duplicate":
      return { badge: "duplicate", label: "Duplicate" };
    case "processing":
      return { badge: "pending", label: "Processing" };
    case "queued":
      return { badge: "pending", label: "Queued" };
    default:
      return { badge: "pending", label: "Uploaded" };
  }
}

export default async function ReceiptsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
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
        description="Configure Supabase environment variables to view your receipts."
      />
    );
  }

  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const searchQuery = params.q?.trim() ?? "";
  const parsedStatus = receiptStatusSchema.safeParse(params.status);
  const activeStatus = parsedStatus.success ? parsedStatus.data : undefined;

  let query = supabase
    .from("receipts")
    .select(
      "id, original_filename, mime_type, file_size, status, uploaded_at",
      { count: "exact" }
    )
    .order("uploaded_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE);

  if (activeStatus) {
    query = query.eq("status", activeStatus);
  }
  if (searchQuery) {
    query = query.ilike("original_filename", `%${searchQuery}%`);
  }

  const { data, count, error } = await query;
  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasNextPage = (data?.length ?? 0) > PAGE_SIZE;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Receipts"
        description="Uploaded receipt images and PDF documents scoped to your account."
        badge={typeof count === "number" ? `${count} total` : undefined}
      />

      {/* Upload Area Foundation (Phase 06) */}
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-8 text-center">
        <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
          <UploadCloud className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-sm font-semibold text-foreground">
          Receipt upload pipeline (Phase 06)
        </h2>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">
          Multi-file JPEG, PNG, WebP, and PDF upload with AI extraction will be
          enabled here in the next phase.
        </p>
      </div>

      <WorkspaceFilterBar
        searchPlaceholder="Search by filename..."
        initialSearch={searchQuery}
        statusOptions={RECEIPT_STATUS_OPTIONS}
        initialStatus={activeStatus ?? "all"}
      />

      {error ? (
        <ErrorState description="Unable to load receipt records right now." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No receipts found"
          description={
            searchQuery || activeStatus
              ? "No receipts match your active filters."
              : "Receipts you upload will appear here."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Filename</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 text-right font-medium">Size</th>
                  <th className="px-4 py-3 font-medium">Uploaded</th>
                  <th className="px-4 py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item) => {
                  const badge = mapReceiptBadge(item.status);
                  const sizeKb = Math.max(1, Math.round(item.file_size / 1024));
                  return (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="max-w-[260px] truncate font-medium text-foreground">
                            {item.original_filename}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {item.mime_type}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-muted-foreground tabular-nums">
                        {sizeKb} KB
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {item.uploaded_at.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <StatusBadge
                          status={badge.badge}
                          labelOverride={badge.label}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            basePath={APP_CONFIG.routes.receipts}
            page={page}
            pageSize={PAGE_SIZE}
            hasNextPage={hasNextPage}
            searchParams={{
              q: searchQuery || undefined,
              status: activeStatus,
            }}
          />
        </div>
      )}
    </div>
  );
}
