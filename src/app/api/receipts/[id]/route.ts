import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import {
  checkReceiptDeletionDependencies,
  getReceiptByIdForUser,
} from "@/features/receipts/services/receipt.service";
import { removeReceiptStorageObjects } from "@/features/receipts/services/storage.service";

const uuidSchema = z.string().uuid();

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
      { error: "Failed to delete receipt record." },
      { status: 500 }
    );
  }

  await removeReceiptStorageObjects(supabase, [receipt.storage_path]).catch(
    () => {}
  );

  return NextResponse.json({ deleted: true, id }, { status: 200 });
}
