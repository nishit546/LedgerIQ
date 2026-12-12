import { NextResponse, type NextRequest } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { uploadCompleteSchema } from "@/features/receipts/schemas/receipt-upload.schema";
import { validateReceiptFileBytes } from "@/features/receipts/utils/file-validation";
import { computeSha256Hex } from "@/features/receipts/utils/file-hash";
import {
  downloadReceiptObjectBytes,
  isUserOwnedStoragePath,
  removeReceiptStorageObjects,
} from "@/features/receipts/services/storage.service";
import {
  findDuplicateReceiptByHash,
  getReceiptByIdForUser,
} from "@/features/receipts/services/receipt.service";

export async function POST(request: NextRequest) {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Storage service is not configured." },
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

  const parsed = uploadCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid completion payload." },
      { status: 400 }
    );
  }

  const {
    receiptId,
    storagePath,
    originalFilename,
    mimeType,
    pageCount,
    duplicateOf,
  } = parsed.data;

  if (!isUserOwnedStoragePath(storagePath, user.id, receiptId)) {
    return NextResponse.json(
      { error: "Unauthorized storage path." },
      { status: 403 }
    );
  }

  try {
    // Idempotency: if this receiptId was already finalized, return it cleanly.
    const alreadyExists = await getReceiptByIdForUser(
      supabase,
      user.id,
      receiptId
    );
    if (alreadyExists) {
      return NextResponse.json({ receipt: alreadyExists }, { status: 200 });
    }

    // Download uploaded object bytes for trusted server-side validation.
    const bytes = await downloadReceiptObjectBytes(supabase, storagePath);
    const validation = validateReceiptFileBytes({
      bytes,
      fileSize: bytes.byteLength,
      mimeType,
      filename: originalFilename,
    });

    if (!validation.valid || !validation.detectedMime) {
      await removeReceiptStorageObjects(supabase, [storagePath]).catch(() => {});
      return NextResponse.json(
        { error: validation.error ?? "Uploaded file failed validation." },
        { status: 400 }
      );
    }

    // Authoritative server-side SHA-256 hash
    const serverHash = await computeSha256Hex(bytes);

    let resolvedDuplicateOf = duplicateOf ?? null;
    if (resolvedDuplicateOf) {
      const target = await getReceiptByIdForUser(
        supabase,
        user.id,
        resolvedDuplicateOf
      );
      if (!target) {
        resolvedDuplicateOf = null;
      }
    } else {
      const matched = await findDuplicateReceiptByHash(
        supabase,
        user.id,
        serverHash
      );
      if (matched) {
        resolvedDuplicateOf = matched.id;
      }
    }

    const status = resolvedDuplicateOf ? "duplicate" : "uploaded";

    const { data: inserted, error: insertError } = await supabase
      .from("receipts")
      .insert({
        id: receiptId,
        user_id: user.id,
        original_filename: originalFilename,
        storage_path: storagePath,
        mime_type: validation.detectedMime,
        file_size: bytes.byteLength,
        file_hash: serverHash,
        page_count: pageCount ?? null,
        status,
        duplicate_of: resolvedDuplicateOf,
      })
      .select(
        "id, original_filename, mime_type, file_size, file_hash, page_count, status, duplicate_of, uploaded_at, processed_at"
      )
      .single();

    if (insertError || !inserted) {
      await removeReceiptStorageObjects(supabase, [storagePath]).catch(() => {});
      return NextResponse.json(
        { error: "Failed to save receipt record." },
        { status: 500 }
      );
    }

    await supabase.rpc("log_user_activity", {
      p_entity_type: "receipt",
      p_entity_id: inserted.id,
      p_action: resolvedDuplicateOf ? "duplicate_detected" : "receipt_uploaded",
      p_metadata: {
        mime_type: inserted.mime_type,
        file_size: inserted.file_size,
      },
    });

    return NextResponse.json({ receipt: inserted }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to finalize receipt upload." },
      { status: 500 }
    );
  }
}
