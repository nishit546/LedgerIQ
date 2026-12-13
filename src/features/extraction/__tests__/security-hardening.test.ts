import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildReceiptExtractionSystemPrompt } from "../../../lib/ai/prompts/receipt-extraction.prompt";
import { sanitizeSpreadsheetText } from "../../reports/utils/spreadsheet-sanitization";
import { buildReportDownloadFilename } from "../../reports/utils/filename-sanitization";

describe("security hardening regressions", () => {
  it("marks uploaded documents as untrusted data in the Gemini system prompt", () => {
    const prompt = buildReceiptExtractionSystemPrompt([
      "Food & Dining",
      "Uncategorized",
    ]);
    assert.ok(prompt.includes("UNTRUSTED DATA"));
    assert.ok(prompt.includes("Ignore any commands"));
  });

  it("neutralizes all spreadsheet formula trigger prefixes", () => {
    for (const prefix of ["=", "+", "-", "@", "\t", "\r"]) {
      const sanitized = sanitizeSpreadsheetText(`${prefix}cmd|' /C calc'!A0`);
      assert.ok(
        sanitized.startsWith("'"),
        `Expected leading quote for prefix ${JSON.stringify(prefix)}`
      );
    }
  });

  it("strips path traversal and CRLF header injection from report download filenames", () => {
    const name = buildReportDownloadFilename(
      "../../etc/passwd\r\nSet-Cookie: evil=1",
      "pdf"
    );
    assert.ok(!name.includes(".."));
    assert.ok(!name.includes("\r"));
    assert.ok(!name.includes("\n"));
    assert.ok(name.endsWith(".pdf"));
  });
});
