import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import {
  checkReceiptDeletionDependencies,
  getReceiptByIdForUser,
} from "@/features/receipts/services/receipt.service";
import { removeReceiptStorageObjects } from "@/features/receipts/services/storage.service";

const uuidSchema = z.string().uuid();
const renameReceiptSchema = z.object({
  originalFilename: z
    .string()
    .trim()
    .min(1, "Filename cannot be empty")
    .max(255, "Filename must be 255 characters or fewer"),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid receipt ID." }, { status: 400 });
  }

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

  const receipt = await getReceiptByIdForUser(supabase, user.id, id);
  if (!receipt) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  return NextResponse.json(
    {
      receipt: {
        id: receipt.id,
        original_filename: receipt.original_filename,
        mime_type: receipt.mime_type,
        file_size: receipt.file_size,
        file_hash: receipt.file_hash,
        page_count: receipt.page_count,
        status: receipt.status,
        duplicate_of: receipt.duplicate_of,
        uploaded_at: receipt.uploaded_at,
        processed_at: receipt.processed_at,
      },
    },
    { status: 200 }
  );
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid receipt ID." }, { status: 400 });
  }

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

  const receipt = await getReceiptByIdForUser(supabase, user.id, id);
  if (!receipt) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  const dep = await checkReceiptDeletionDependencies(supabase, user.id, id);
  if (dep.blocked) {
    return NextResponse.json(
      { error: dep.reason ?? "Receipt is protected by financial dependencies." },
      { status: 409 }
    );
  }

  const { error: deleteError } = await supabase
    .from("receipts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (deleteError) {
    return NextResponse.json(
      { error: "Receipt deletion failed. Please try again." },
      { status: 500 }
    );
  }

  const storageCleaned = await removeReceiptStorageObjects(supabase, [
    receipt.storage_path,
  ]);

  await supabase.rpc("log_user_activity", {
    p_entity_type: "receipt",
    p_entity_id: id,
    p_action: "receipt_deleted",
    p_metadata: {
      original_filename: receipt.original_filename,
      storage_cleaned: storageCleaned,
    },
  });

  return NextResponse.json(
    { deleted: true, id, storageCleaned },
    { status: 200 }
  );
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid receipt ID." }, { status: 400 });
  }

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

  const parsed = renameReceiptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid filename." },
      { status: 400 }
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from("receipts")
    .update({ original_filename: parsed.data.originalFilename })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, original_filename")
    .maybeSingle();

  if (updateError || !updated) {
    return NextResponse.json(
      { error: "Receipt not found or rename failed." },
      { status: 404 }
    );
  }

  await supabase.rpc("log_user_activity", {
    p_entity_type: "receipt",
    p_entity_id: id,
    p_action: "receipt_renamed",
    p_metadata: { original_filename: updated.original_filename },
  });

  return NextResponse.json({ receipt: updated }, { status: 200 });
}
