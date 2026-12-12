import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getReceiptByIdForUser } from "@/features/receipts/services/receipt.service";
import { createReceiptSignedPreviewUrl } from "@/features/receipts/services/storage.service";
import { ErrorState } from "@/components/shared/error-state";
import { ReceiptDetailsView } from "@/features/receipts/components/receipt-details";

export const metadata: Metadata = {
  title: "Receipt Details",
  description: "Inspect uploaded receipt document and processing timeline.",
};

export default async function ReceiptDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireAuthenticatedUser(
    `${APP_CONFIG.routes.receipts}/${id}`
  );

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to view receipt details."
      />
    );
  }

  const receipt = await getReceiptByIdForUser(supabase, user.id, id);
  if (!receipt) {
    notFound();
  }

  const signedUrl = await createReceiptSignedPreviewUrl(
    supabase,
    receipt.storage_path
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={APP_CONFIG.routes.receipts}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to receipts
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          Receipt Details
        </h1>
      </div>

      <ReceiptDetailsView receipt={receipt} signedUrl={signedUrl} />
    </div>
  );
}
