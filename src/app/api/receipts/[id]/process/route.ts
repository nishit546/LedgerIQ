import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { AiExtractionError } from "@/lib/ai/errors";
import { checkUserTableRateLimit } from "@/lib/security/rate-limit";
import { processReceiptExtraction } from "@/features/extraction/services/extraction.service";

const uuidSchema = z.string().uuid();

export async function POST(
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

  const rate = await checkUserTableRateLimit(
    supabase,
    "processing_jobs",
    "created_at",
    user.id,
    15,
    60
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many extraction requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const result = await processReceiptExtraction({
      supabase,
      userId: user.id,
      receiptId: id,
    });
    return NextResponse.json({ result }, { status: 200 });
  } catch (err) {
    if (err instanceof AiExtractionError) {
      const statusCode =
        err.code === "AI_NOT_CONFIGURED"
          ? 503
          : err.code === "AI_RATE_LIMITED"
            ? 429
            : err.code === "AI_UNSUPPORTED_DOCUMENT"
              ? 400
              : 500;
      return NextResponse.json(
        { error: err.message, code: err.code, retryable: err.retryable },
        { status: statusCode }
      );
    }

    return NextResponse.json(
      { error: "Unable to process receipt extraction." },
      { status: 500 }
    );
  }
}
