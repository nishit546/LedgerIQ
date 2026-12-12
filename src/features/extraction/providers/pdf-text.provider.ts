import "server-only";

import { extractText, getDocumentProxy } from "unpdf";
import { EXTRACTION_CONFIG } from "@/constants/extraction-config";
import { AiExtractionError } from "@/lib/ai/errors";

export interface PdfTextExtractionResult {
  pageCount: number;
  text: string;
  hasSufficientText: boolean;
}

/**
 * Extracts text from a PDF server-side using `unpdf`, preserving page boundaries
 * and enforcing configured page limits without rasterizing pages.
 */
export async function extractPdfTextServer(
  bytes: Uint8Array
): Promise<PdfTextExtractionResult> {
  const start = Date.now();
  try {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);

    const pdf = await getDocumentProxy(copy);
    const totalPages = pdf.numPages;

    if (totalPages > EXTRACTION_CONFIG.maxPdfPages) {
      await pdf.cleanup();
      throw new AiExtractionError(
        "AI_UNSUPPORTED_DOCUMENT",
        `PDF has ${totalPages} pages, exceeding the ${EXTRACTION_CONFIG.maxPdfPages}-page processing limit.`,
        false
      );
    }

    const { text: pagesText } = await extractText(pdf, { mergePages: false });
    await pdf.cleanup();

    const pageArray = Array.isArray(pagesText) ? pagesText : [String(pagesText ?? "")];
    const formatted = pageArray
      .map((pageText, index) => `--- Page ${index + 1} ---\n${pageText.trim()}`)
      .join("\n\n")
      .trim();

    const nonWhitespaceChars = formatted.replace(/\s+/g, "").length;
    const minRequired =
      Math.max(1, totalPages) * EXTRACTION_CONFIG.minPdfTextCharsPerPage;

    void start;
    return {
      pageCount: totalPages,
      text: formatted,
      hasSufficientText: nonWhitespaceChars >= minRequired,
    };
  } catch (err) {
    if (err instanceof AiExtractionError) {
      throw err;
    }
    throw new AiExtractionError(
      "AI_UNSUPPORTED_DOCUMENT",
      "Unable to read PDF document. The file may be corrupted or encrypted.",
      false
    );
  }
}
