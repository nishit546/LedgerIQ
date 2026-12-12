import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getReceiptByIdForUser } from "@/features/receipts/services/receipt.service";
import { getReceiptProcessingHistory } from "@/features/extraction/services/processing-job.service";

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

  const [jobs, expenseRes, receiptMetaRes] = await Promise.all([
    getReceiptProcessingHistory(supabase, id),
    supabase
      .from("expenses")
      .select(
        "id, merchant_name, merchant_address, receipt_number, transaction_date, description, currency, subtotal, tax_amount, discount_amount, total_amount, payment_method, status, extraction_method, validation_flags, categories(name)"
      )
      .eq("receipt_id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("receipts")
      .select("extraction_metadata")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  let lineItems: Array<{
    id: string;
    item_name: string;
    quantity: number | null;
    unit_price: number | null;
    tax_amount: number | null;
    total_price: number | null;
    position: number;
  }> = [];

  if (expenseRes.data?.id) {
    const itemsRes = await supabase
      .from("expense_items")
      .select(
        "id, item_name, quantity, unit_price, tax_amount, total_price, position"
      )
      .eq("expense_id", expenseRes.data.id)
      .eq("user_id", user.id)
      .order("position", { ascending: true });
    lineItems = itemsRes.data ?? [];
  }

  return NextResponse.json(
    {
      receipt: {
        id: receipt.id,
        original_filename: receipt.original_filename,
        mime_type: receipt.mime_type,
        file_size: receipt.file_size,
        page_count: receipt.page_count,
        status: receipt.status,
        uploaded_at: receipt.uploaded_at,
        processed_at: receipt.processed_at,
        extraction_metadata: receiptMetaRes.data?.extraction_metadata ?? null,
      },
      jobs,
      expense: expenseRes.data ?? null,
      lineItems,
    },
    { status: 200 }
  );
}
