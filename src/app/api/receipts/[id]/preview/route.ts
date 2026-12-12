import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { UPLOAD_CONFIG } from "@/constants/upload-config";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getReceiptByIdForUser } from "@/features/receipts/services/receipt.service";
import { createReceiptSignedPreviewUrl } from "@/features/receipts/services/storage.service";

const uuidSchema = z.string().uuid();

export async function GET(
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

  const receipt = await getReceiptByIdForUser(supabase, user.id, id);
  if (!receipt) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  const download = new URL(request.url).searchParams.get("download") === "true";

  try {
    const signedUrl = await createReceiptSignedPreviewUrl(
      supabase,
      receipt.storage_path,
      download ? receipt.original_filename : undefined
    );

    return NextResponse.json(
      {
        signedUrl,
        expiresInSeconds: UPLOAD_CONFIG.signedUrlTtlSeconds,
        mimeType: receipt.mime_type,
        originalFilename: receipt.original_filename,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to generate preview URL." },
      { status: 500 }
    );
  }
}
