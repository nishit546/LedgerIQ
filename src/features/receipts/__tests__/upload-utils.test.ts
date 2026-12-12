import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  inspectFileSignature,
  isPdfEncrypted,
  sanitizeFilename,
  validateReceiptFileBytes,
} from "../utils/file-validation";
import { computeSha256Hex } from "../utils/file-hash";
import { runWithBoundedConcurrency } from "../utils/upload-concurrency";
import { UPLOAD_CONFIG } from "../../../constants/upload-config";

describe("Receipt File Validation & Magic Bytes", () => {
  it("accepts valid JPEG, PNG, WebP, and PDF signatures", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const pdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj");

    assert.equal(inspectFileSignature(jpeg), "image/jpeg");
    assert.equal(inspectFileSignature(png), "image/png");
    assert.equal(inspectFileSignature(webp), "image/webp");
    assert.equal(inspectFileSignature(pdf), "application/pdf");
  });

  it("rejects spoofed MIME types and executable headers", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const spoofed = validateReceiptFileBytes({
      bytes: pngBytes,
      fileSize: pngBytes.length,
      mimeType: "image/jpeg",
      filename: "receipt.jpg",
    });
    assert.equal(spoofed.valid, false);
    assert.equal(spoofed.retryable, false);

    const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const exeResult = validateReceiptFileBytes({
      bytes: exeBytes,
      fileSize: exeBytes.length,
      mimeType: "application/pdf",
      filename: "invoice.pdf",
    });
    assert.equal(exeResult.valid, false);
  });

  it("rejects empty files and oversized files", () => {
    const empty = validateReceiptFileBytes({
      bytes: new Uint8Array(0),
      fileSize: 0,
      mimeType: "image/jpeg",
      filename: "empty.jpg",
    });
    assert.equal(empty.valid, false);

    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const oversized = validateReceiptFileBytes({
      bytes: jpeg,
      fileSize: UPLOAD_CONFIG.maxFileSizeBytes + 1,
      mimeType: "image/jpeg",
      filename: "huge.jpg",
    });
    assert.equal(oversized.valid, false);
  });

  it("detects and rejects encrypted PDFs", () => {
    const encryptedPdf = new TextEncoder().encode(
      "%PDF-1.7\n1 0 obj\n<< /Encrypt 2 0 R >>\nendobj"
    );
    assert.equal(isPdfEncrypted(encryptedPdf), true);

    const res = validateReceiptFileBytes({
      bytes: encryptedPdf,
      fileSize: encryptedPdf.length,
      mimeType: "application/pdf",
      filename: "locked.pdf",
    });
    assert.equal(res.valid, false);
  });

  it("sanitizes filenames against path traversal", () => {
    assert.equal(
      sanitizeFilename("../../etc/passwd/my receipt (1).PDF"),
      "my-receipt-1.pdf"
    );
  });
});

describe("SHA-256 Hashing & Bounded Concurrency", () => {
  it("computes deterministic SHA-256 hex digests", async () => {
    const sample = new TextEncoder().encode("LedgerIQ synthetic receipt");
    const h1 = await computeSha256Hex(sample);
    const h2 = await computeSha256Hex(sample);
    assert.equal(h1.length, 64);
    assert.equal(h1, h2);
  });

  it("enforces bounded concurrency and isolates failures", async () => {
    let active = 0;
    let maxActive = 0;
    const completed: number[] = [];

    await runWithBoundedConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 10));
      active -= 1;
      if (n === 3) {
        throw new Error("Simulated per-item failure");
      }
      completed.push(n);
    });

    assert.ok(maxActive <= 2);
    assert.deepEqual(completed.sort(), [1, 2, 4, 5, 6]);
  });
});
