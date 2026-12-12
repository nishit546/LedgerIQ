import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type { Json } from "@/types/database.types";
import { EXTRACTION_CONFIG } from "@/constants/extraction-config";
import { getOptionalOcrFallbackConfig, isGeminiConfigured } from "@/lib/ai/config";
import { AiExtractionError } from "@/lib/ai/errors";
import { listCategories } from "@/services/categories.service";
import { getReceiptByIdForUser } from "@/features/receipts/services/receipt.service";
import { downloadReceiptObjectBytes } from "@/features/receipts/services/storage.service";
import { identifyReceiptDocument } from "@/features/extraction/utils/document-identification";
import { validateExtractedFinancialData } from "@/features/extraction/utils/financial-validation";
import { extractPdfTextServer } from "@/features/extraction/providers/pdf-text.provider";
import { extractWithGemini } from "@/features/extraction/providers/gemini.provider";
import { extractRawTextWithOcrFallback } from "@/features/extraction/providers/ocr-fallback.provider";
import { resolveAuthorizedCategory } from "@/features/extraction/services/categorization.service";
import {
  acquireProcessingJob,
  completeProcessingJob,
  failProcessingJob,
} from "@/features/extraction/services/processing-job.service";
import { evaluateDuplicateCandidatesForExpense } from "@/features/expenses/services/duplicate-detection.service";

export interface ProcessReceiptResult {
  receiptId: string;
  jobId: string;
  expenseId: string | null;
  status: "extracted" | "needs_review";
  processingMethod: string;
  durationMs: number;
}

export async function processReceiptExtraction(params: {
  supabase: TypedSupabaseClient;
  userId: string;
  receiptId: string;
}): Promise<ProcessReceiptResult> {
  const { supabase, userId, receiptId } = params;
  const startedAt = Date.now();

  const receipt = await getReceiptByIdForUser(supabase, userId, receiptId);
  if (!receipt) {
    throw new AiExtractionError(
      "AI_UNSUPPORTED_DOCUMENT",
      "Receipt not found.",
      false
    );
  }

  if (receipt.status === "verified") {
    throw new AiExtractionError(
      "AI_UNSUPPORTED_DOCUMENT",
      "Verified receipts cannot be reprocessed automatically.",
      false
    );
  }

  if (!isGeminiConfigured() && !getOptionalOcrFallbackConfig()) {
    throw new AiExtractionError(
      "AI_NOT_CONFIGURED",
      "AI extraction is not configured. Set GEMINI_API_KEY in environment variables.",
      false
    );
  }

  const initialModel =
    process.env.GEMINI_MODEL?.trim() || EXTRACTION_CONFIG.defaultGeminiModel;

  const job = await acquireProcessingJob(supabase, {
    receiptId,
    processingMethod:
      receipt.mime_type === "application/pdf" ? "gemini_pdf" : "gemini_vision",
    provider: isGeminiConfigured() ? "google_gemini" : "external_ocr",
    modelName: isGeminiConfigured() ? initialModel : null,
  });

  if (!job.acquired || !job.jobId) {
    throw new AiExtractionError(
      "AI_PROVIDER_ERROR",
      job.reason ?? "Processing is already active for this receipt.",
      false
    );
  }

  const jobId = job.jobId;

  try {
    const [bytes, categories] = await Promise.all([
      downloadReceiptObjectBytes(supabase, receipt.storage_path),
      listCategories(supabase),
    ]);

    const docInfo = identifyReceiptDocument({
      bytes,
      declaredMime: receipt.mime_type,
      filename: receipt.original_filename,
    });

    let extractedPdfText: string | null = null;
    let pdfPageCount: number | null = receipt.page_count;

    if (docInfo.isPdf) {
      const pdfResult = await extractPdfTextServer(bytes);
      pdfPageCount = pdfResult.pageCount;
      if (pdfResult.hasSufficientText) {
        extractedPdfText = pdfResult.text;
      }
    }

    const categoryNames = categories.map((c) => c.name);

    if (isGeminiConfigured()) {
      const aiOutput = await extractWithGemini({
        bytes,
        mimeType: docInfo.mimeType,
        availableCategories: categoryNames,
        extractedPdfText,
        pageCount: pdfPageCount,
      });

      const structured = aiOutput.structuredData;
      if (!structured) {
        throw new AiExtractionError(
          "AI_MALFORMED_RESPONSE",
          "Extraction produced no structured output.",
          false
        );
      }

      const validation = validateExtractedFinancialData(structured);
      const resolvedCategory = resolveAuthorizedCategory({
        suggestedCategory: structured.suggestedCategory,
        merchantName: structured.merchantName,
        description: structured.description,
        categories,
      });

      const receiptStatus: "extracted" | "needs_review" =
        validation.requiresReview ? "needs_review" : "extracted";
      const expenseStatus = validation.requiresReview ? "needs_review" : "draft";
      const totalDurationMs = Date.now() - startedAt;

      const extractionMetadata: Json = {
        provider: aiOutput.provider,
        modelName: aiOutput.modelName,
        processingMethod: aiOutput.processingMethod,
        durationMs: totalDurationMs,
        tokenUsage: (aiOutput.tokenUsage ?? null) as Json,
        pageCount: pdfPageCount,
        missingFields: structured.missingFields,
        ambiguousFields: structured.ambiguousFields,
        originalTransactionDate: structured.transactionDate,
        originalCurrency: structured.currency,
        merchantTaxId: structured.merchantTaxId,
      };

      const expensePayload: Json = {
        category_id: resolvedCategory.categoryId,
        merchant_name: structured.merchantName,
        merchant_address: structured.merchantAddress,
        receipt_number: structured.receiptNumber ?? structured.invoiceNumber,
        transaction_date: validation.normalizedDate,
        description: structured.description,
        currency: validation.normalizedCurrency,
        subtotal: structured.subtotal,
        tax_amount: structured.taxAmount,
        discount_amount: structured.discountAmount,
        total_amount: structured.totalAmount,
        payment_method: structured.paymentMethod,
        status: expenseStatus,
        extraction_method: aiOutput.processingMethod,
        confidence_metadata: {
          provider: aiOutput.provider,
          modelName: aiOutput.modelName,
          requiresReview: validation.requiresReview,
          ambiguousFields: structured.ambiguousFields,
          missingFields: structured.missingFields,
        },
        validation_flags: validation.validationFlags as unknown as Json,
      };

      const lineItemsPayload: Json = structured.lineItems.map((item) => ({
        item_name: item.itemName,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        tax_amount: item.taxAmount,
        total_price: item.totalPrice,
        metadata: item.sourcePage ? { source_page: item.sourcePage } : null,
      }));

      const expenseId = await completeProcessingJob(supabase, {
        jobId,
        receiptId,
        receiptStatus,
        rawOcrText: aiOutput.rawOcrText,
        extractedData: structured as unknown as Json,
        extractionMetadata,
        processingTimeMs: totalDurationMs,
        expense: expensePayload,
        lineItems: lineItemsPayload,
      });

      await evaluateDuplicateCandidatesForExpense(
        supabase,
        userId,
        expenseId
      ).catch(() => {});

      return {
        receiptId,
        jobId,
        expenseId,
        status: receiptStatus,
        processingMethod: aiOutput.processingMethod,
        durationMs: totalDurationMs,
      };
    }

    // Optional OCR fallback path when Gemini is unavailable and OCR_SERVICE_URL is set.
    const ocrFallback = await extractRawTextWithOcrFallback({
      bytes,
      mimeType: docInfo.mimeType,
      filename: receipt.original_filename,
    });

    const totalDurationMs = Date.now() - startedAt;
    const uncategorized = resolveAuthorizedCategory({
      suggestedCategory: "Uncategorized",
      merchantName: null,
      description: null,
      categories,
    });

    const expenseId = await completeProcessingJob(supabase, {
      jobId,
      receiptId,
      receiptStatus: "needs_review",
      rawOcrText: ocrFallback.rawOcrText,
      extractedData: {
        schemaVersion: EXTRACTION_CONFIG.schemaVersion,
        ocrOnly: true,
      },
      extractionMetadata: {
        provider: "external_ocr",
        engine: ocrFallback.engine,
        ocrConfidence: ocrFallback.ocrConfidence,
        durationMs: totalDurationMs,
      },
      processingTimeMs: totalDurationMs,
      expense: {
        category_id: uncategorized.categoryId,
        status: "needs_review",
        extraction_method: "ocr_fallback",
        validation_flags: [
          {
            code: "OCR_TEXT_ONLY",
            severity: "warning",
            message:
              "Raw OCR text was captured; structured fields require manual review because Gemini is not configured.",
          },
        ],
      },
      lineItems: [],
    });

    return {
      receiptId,
      jobId,
      expenseId,
      status: "needs_review",
      processingMethod: "ocr_fallback",
      durationMs: totalDurationMs,
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const code = err instanceof AiExtractionError ? err.code : "AI_PROVIDER_ERROR";
    const safeMessage =
      err instanceof AiExtractionError
        ? err.message
        : "Unexpected error during document extraction.";

    await failProcessingJob(supabase, {
      jobId,
      receiptId,
      errorCode: code,
      errorMessage: safeMessage,
      processingTimeMs: durationMs,
    }).catch(() => {});

    throw err;
  }
}
