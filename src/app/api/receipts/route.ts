import { NextResponse, type NextRequest } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { receiptStatusSchema } from "@/lib/validations/receipt.schema";
import {
  allowedMimeTypeSchema,
  bulkDeleteReceiptsSchema,
} from "@/features/receipts/schemas/receipt-upload.schema";
import {
  checkReceiptDeletionDependencies,
  getReceiptByIdForUser,
} from "@/features/receipts/services/receipt.service";
import { removeReceiptStorageObjects } from "@/features/receipts/services/storage.service";

export async function GET(request: NextRequest) {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database service is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParams.get("pageSize") ?? "15", 10) || 15)
  );
  const offset = (page - 1) * pageSize;

  const q = searchParams.get("q")?.trim() ?? "";
  const statusParsed = receiptStatusSchema.safeParse(searchParams.get("status"));
  const mimeParsed = allowedMimeTypeSchema.safeParse(searchParams.get("mime"));
  const sort = searchParams.get("sort") === "oldest" ? "oldest" : "newest";

  let query = supabase
    .from("receipts")
    .select(
      "id, original_filename, mime_type, file_size, file_hash, page_count, status, duplicate_of, uploaded_at, processed_at",
      { count: "exact" }
    )
    .order("uploaded_at", { ascending: sort === "oldest" })
    .range(offset, offset + pageSize - 1);

  if (statusParsed.success) query = query.eq("status", statusParsed.data);
  if (mimeParsed.success) query = query.eq("mime_type", mimeParsed.data);
  if (q) query = query.ilike("original_filename", `%${q}%`);

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load receipts." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      receipts: data ?? [],
      total: count ?? 0,
      page,
      pageSize,
    },
    { status: 200 }
  );
}

export async function DELETE(request: NextRequest) {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database service is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = bulkDeleteReceiptsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid receipt IDs." },
      { status: 400 }
    );
  }

  const deletedIds: string[] = [];
  const blocked: Array<{ id: string; reason: string }> = [];

  for (const id of parsed.data.receiptIds) {
    const receipt = await getReceiptByIdForUser(supabase, user.id, id);
    if (!receipt) continue;

    const dep = await checkReceiptDeletionDependencies(supabase, user.id, id);
    if (dep.blocked) {
      blocked.push({ id, reason: dep.reason ?? "Protected financial record." });
      continue;
    }

    const { error: delError } = await supabase
      .from("receipts")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (!delError) {
      await removeReceiptStorageObjects(supabase, [receipt.storage_path]).catch(
        () => {}
      );
      deletedIds.push(id);
    }
  }

  return NextResponse.json(
    {
      deletedCount: deletedIds.length,
      deletedIds,
      blocked,
    },
    { status: 200 }
  );
}
