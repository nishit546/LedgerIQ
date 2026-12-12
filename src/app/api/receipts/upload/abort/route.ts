import { NextResponse, type NextRequest } from "next/server";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { uploadAbortSchema } from "@/features/receipts/schemas/receipt-upload.schema";
import {
  isUserOwnedStoragePath,
  removeReceiptStorageObjects,
} from "@/features/receipts/services/storage.service";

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

  const parsed = uploadAbortSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid abort payload." },
      { status: 400 }
    );
  }

  if (!isUserOwnedStoragePath(parsed.data.storagePath, user.id)) {
    return NextResponse.json(
      { error: "Unauthorized storage path." },
      { status: 403 }
    );
  }

  try {
    await removeReceiptStorageObjects(supabase, [parsed.data.storagePath]);
    return NextResponse.json({ cleaned: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to clean up aborted upload." },
      { status: 500 }
    );
  }
}
