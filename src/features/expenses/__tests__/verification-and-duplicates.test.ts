import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeMerchantName } from "../utils/merchant-normalization";
import {
  combinedMerchantSimilarity,
  levenshteinSimilarity,
  tokenSimilarity,
} from "../utils/string-similarity";
import {
  DUPLICATE_THRESHOLDS,
  scoreDuplicateCandidate,
} from "../utils/duplicate-scoring";
import { validateExpenseForVerification } from "../utils/verification-validation";

describe("merchant normalization", () => {
  it("normalizes casing, legal suffixes, punctuation and whitespace", () => {
    assert.equal(
      normalizeMerchantName("  Blue Tokai Coffee Roasters Pvt. Ltd. "),
      "blue tokai coffee roasters"
    );
    assert.equal(normalizeMerchantName("UBER* TRIP HELP.UBER.COM"), "uber trip help uber com");
    assert.equal(normalizeMerchantName(null), null);
  });
});

describe("string similarity", () => {
  it("computes high similarity for minor OCR typos", () => {
    const lev = levenshteinSimilarity("blue tokai", "bluetokai");
    assert.ok(lev >= 0.85, `expected >= 0.85, got ${lev}`);
  });

  it("computes token similarity regardless of word order", () => {
    const tok = tokenSimilarity("coffee house mumbai", "mumbai coffee house");
    assert.equal(tok, 1);
  });

  it("combined similarity handles both typos and reordered tokens", () => {
    const sim = combinedMerchantSimilarity(
      "amazon retail india",
      "amazon india retail"
    );
    assert.ok(sim >= 0.9, `expected >= 0.9, got ${sim}`);
  });
});

describe("duplicate scoring", () => {
  it("flags high_similarity for identical merchant, date, currency, amount and receipt #", () => {
    const res = scoreDuplicateCandidate(
      {
        merchantName: "Blue Tokai Coffee Pvt Ltd",
        transactionDate: "2026-10-12",
        currency: "INR",
        totalAmount: "450.00",
        receiptNumber: "INV-2026-091",
      },
      {
        merchantName: "BLUE TOKAI COFFEE",
        transactionDate: "2026-10-12",
        currency: "INR",
        totalAmount: 450,
        receiptNumber: "INV-2026-091",
      }
    );

    assert.equal(res.label, "high_similarity");
    assert.ok(res.score >= DUPLICATE_THRESHOLDS.highSimilarityScore);
    assert.ok(res.signals.includes("exact_merchant"));
    assert.ok(res.signals.includes("matching_amount_currency"));
    assert.ok(res.signals.includes("exact_date"));
    assert.ok(res.signals.includes("matching_receipt_number"));
  });

  it("does not flag different currencies as duplicates even with same amount and date", () => {
    const res = scoreDuplicateCandidate(
      {
        merchantName: "Uber",
        transactionDate: "2026-10-12",
        currency: "INR",
        totalAmount: 500,
        receiptNumber: null,
      },
      {
        merchantName: "Uber",
        transactionDate: "2026-10-12",
        currency: "USD",
        totalAmount: 500,
        receiptNumber: null,
      }
    );

    assert.equal(res.label, "insufficient_evidence");
  });

  it("does not treat recurring monthly subscriptions 30 days apart as duplicates", () => {
    const res = scoreDuplicateCandidate(
      {
        merchantName: "AWS Cloud Services",
        transactionDate: "2026-09-01",
        currency: "USD",
        totalAmount: 49.0,
        receiptNumber: "AWS-09",
      },
      {
        merchantName: "AWS Cloud Services",
        transactionDate: "2026-10-01",
        currency: "USD",
        totalAmount: 49.0,
        receiptNumber: "AWS-10",
      }
    );

    assert.equal(res.label, "insufficient_evidence");
  });

  it("never counts missing fields as matches", () => {
    const res = scoreDuplicateCandidate(
      {
        merchantName: null,
        transactionDate: null,
        currency: "INR",
        totalAmount: null,
        receiptNumber: null,
      },
      {
        merchantName: null,
        transactionDate: null,
        currency: "INR",
        totalAmount: null,
        receiptNumber: null,
      }
    );

    assert.equal(res.score, 0);
    assert.equal(res.label, "insufficient_evidence");
    assert.equal(res.signals.length, 0);
  });
});

describe("verification validation (Decimal.js)", () => {
  it("allows verification when required fields and totals reconcile", () => {
    const res = validateExpenseForVerification({
      merchant_name: "Blue Tokai",
      transaction_date: "2026-10-12",
      currency: "INR",
      subtotal: "100.00",
      tax_amount: "18.00",
      discount_amount: "0.00",
      total_amount: "118.00",
      line_items: [
        {
          item_name: "Pour Over",
          quantity: 2,
          unit_price: "50.00",
          total_price: "100.00",
        },
      ],
    });

    assert.equal(res.canVerify, true);
    assert.equal(res.blockingErrors.length, 0);
    assert.equal(res.reviewWarnings.length, 0);
  });

  it("blocks verification when required fields are missing", () => {
    const res = validateExpenseForVerification({
      merchant_name: "  ",
      transaction_date: null,
      currency: "",
      subtotal: null,
      tax_amount: null,
      discount_amount: null,
      total_amount: null,
    });

    assert.equal(res.canVerify, false);
    const codes = res.blockingErrors.map((e) => e.code);
    assert.ok(codes.includes("MISSING_MERCHANT"));
    assert.ok(codes.includes("MISSING_DATE"));
    assert.ok(codes.includes("UNKNOWN_CURRENCY"));
    assert.ok(codes.includes("MISSING_TOTAL"));
  });

  it("emits review warnings for subtotal + tax - discount mismatch", () => {
    const res = validateExpenseForVerification({
      merchant_name: "Hotel Taj",
      transaction_date: "2026-10-12",
      currency: "INR",
      subtotal: "1000.00",
      tax_amount: "180.00",
      discount_amount: "50.00",
      total_amount: "1200.00",
    });

    assert.equal(res.canVerify, true);
    assert.ok(
      res.reviewWarnings.some((w) => w.code === "TOTAL_MISMATCH")
    );
  });
});
