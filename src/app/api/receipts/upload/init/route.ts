import { NextResponse, type NextRequest } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { checkUserTableRateLimit } from "@/lib/security/rate-limit";
import { uploadInitSchema } from "@/features/receipts/schemas/receipt-upload.schema";
import {
  hasAllowedExtension,
  sanitizeFilename,
} from "@/features/receipts/utils/file-validation";
import { createReceiptSignedUploadUrl } from "@/features/receipts/services/storage.service";
import { findDuplicateReceiptByHash } from "@/features/receipts/services/receipt.service";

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

  const rate = await checkUserTableRateLimit(
    supabase,
    "receipts",
    "uploaded_at",
    user.id,
    30,
    60
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please wait a moment before uploading more receipts." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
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

  const parsed = uploadInitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid upload metadata." },
      { status: 400 }
    );
  }

  const { originalFilename, fileHash, allowDuplicate } = parsed.data;
  if (!hasAllowedExtension(originalFilename)) {
    return NextResponse.json(
      { error: "Unsupported file extension. Allowed: JPG, PNG, WebP, or PDF." },
      { status: 400 }
    );
  }

  try {
    const existingDuplicate = await findDuplicateReceiptByHash(
      supabase,
      user.id,
      fileHash
    );

    if (existingDuplicate && !allowDuplicate) {
      return NextResponse.json(
        {
          duplicate: true,
          existingReceipt: {
            id: existingDuplicate.id,
            originalFilename: existingDuplicate.original_filename,
            uploadedAt: existingDuplicate.uploaded_at,
            status: existingDuplicate.status,
          },
        },
        { status: 200 }
      );
    }

    const receiptId = crypto.randomUUID();
    const safeName = sanitizeFilename(originalFilename);
    const uniquePrefix = crypto.randomUUID().slice(0, 8);
    const storagePath = `${user.id}/${receiptId}/${uniquePrefix}-${safeName}`;

    const signed = await createReceiptSignedUploadUrl(supabase, storagePath);

    return NextResponse.json(
      {
        duplicate: false,
        receiptId,
        storagePath: signed.path,
        signedUrl: signed.signedUrl,
        token: signed.token,
        duplicateOf: existingDuplicate?.id ?? null,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to initialize receipt upload." },
      { status: 500 }
    );
  }
}
