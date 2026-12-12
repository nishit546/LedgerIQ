import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { structuredExtractionSchema } from "../schemas/extraction.schema";
import { normalizeTransactionDate } from "../utils/date-normalization";
import { normalizeCurrency } from "../utils/currency-normalization";
import {
  parseDecimalToScaled,
  validateExtractedFinancialData,
} from "../utils/financial-validation";
import { resolveAuthorizedCategory } from "../services/categorization.service";

const SYNTHETIC_CATEGORIES = [
  { id: "cat-food", user_id: null, name: "Food & Dining", description: null, icon: null, color: null, is_default: true },
  { id: "cat-travel", user_id: null, name: "Travel", description: null, icon: null, color: null, is_default: true },
  { id: "cat-fuel", user_id: null, name: "Fuel", description: null, icon: null, color: null, is_default: true },
  { id: "cat-uncat", user_id: null, name: "Uncategorized", description: null, icon: null, color: null, is_default: true },
];

describe("Date & Currency Normalization", () => {
  it("normalizes unambiguous ISO, DMY, and month-name dates", () => {
    assert.equal(normalizeTransactionDate("2026-11-18").normalizedDate, "2026-11-18");
    assert.equal(normalizeTransactionDate("25/11/2026").normalizedDate, "2026-11-25");
    assert.equal(normalizeTransactionDate("18 Nov 2026").normalizedDate, "2026-11-18");
    assert.equal(normalizeTransactionDate("Nov 18, 2026").normalizedDate, "2026-11-18");
  });

  it("flags ambiguous DD/MM vs MM/DD dates when context is absent", () => {
    const res = normalizeTransactionDate("05/06/2026", { preferDayFirst: false });
    assert.equal(res.normalizedDate, null);
    assert.equal(res.ambiguous, true);
    assert.equal(res.originalValue, "05/06/2026");

    const indianContext = normalizeTransactionDate("05/06/2026", { preferDayFirst: true });
    assert.equal(indianContext.normalizedDate, "2026-06-05");
    assert.equal(indianContext.ambiguous, true);
  });

  it("handles unambiguous currencies and flags ambiguous $ symbol", () => {
    assert.equal(normalizeCurrency("₹").currency, "INR");
    assert.equal(normalizeCurrency("INR").currency, "INR");
    assert.equal(normalizeCurrency("EUR").currency, "EUR");

    const dollar = normalizeCurrency("$");
    assert.equal(dollar.currency, null);
    assert.equal(dollar.ambiguous, true);
  });
});

describe("Decimal-Safe Financial Validation (Synthetic Ground Truth)", () => {
  it("validates a clean Indian GST restaurant receipt without review flags", () => {
    const parsed = structuredExtractionSchema.parse({
      documentType: "receipt",
      isFinancialDocument: true,
      merchantName: "Synthetic Spice Bistro",
      merchantTaxId: "29ABCDE1234F1Z5",
      transactionDate: "18/11/2026",
      currency: "INR",
      subtotal: "1000.00",
      taxAmount: "50.00",
      discountAmount: "0.00",
      totalAmount: "1050.00",
      suggestedCategory: "Food & Dining",
      lineItems: [{ itemName: "Lunch Combo", quantity: "2", totalPrice: "1000.00" }],
      missingFields: [],
      ambiguousFields: [],
      validationWarnings: [],
      requiresReview: false,
    });

    const outcome = validateExtractedFinancialData(parsed);
    assert.equal(outcome.normalizedDate, "2026-11-18");
    assert.equal(outcome.normalizedCurrency, "INR");
    assert.equal(outcome.requiresReview, false);
    assert.equal(outcome.validationFlags.length, 0);
  });

  it("supports legitimate negative refund receipts", () => {
    const parsed = structuredExtractionSchema.parse({
      documentType: "credit_note",
      isFinancialDocument: true,
      merchantName: "Synthetic Cloud Store",
      transactionDate: "2026-11-20",
      currency: "USD",
      subtotal: "-49.99",
      taxAmount: "0.00",
      totalAmount: "-49.99",
      requiresReview: false,
    });

    const outcome = validateExtractedFinancialData(parsed);
    assert.equal(outcome.normalizedCurrency, "USD");
    assert.ok(outcome.validationFlags.some((f) => f.code === "NEGATIVE_AMOUNT_REFUND"));
  });

  it("flags arithmetic mismatches without overwriting printed total", () => {
    const parsed = structuredExtractionSchema.parse({
      documentType: "receipt",
      isFinancialDocument: true,
      merchantName: "Synthetic Mart",
      transactionDate: "2026-11-20",
      currency: "INR",
      subtotal: "500.00",
      taxAmount: "25.00",
      totalAmount: "900.00",
      requiresReview: false,
    });

    const outcome = validateExtractedFinancialData(parsed);
    assert.equal(outcome.requiresReview, true);
    assert.ok(outcome.validationFlags.some((f) => f.code === "TOTAL_MISMATCH"));
  });

  it("flags non-financial documents and missing required fields", () => {
    const parsed = structuredExtractionSchema.parse({
      documentType: "non_financial",
      isFinancialDocument: false,
      merchantName: null,
      transactionDate: null,
      currency: null,
      totalAmount: null,
      requiresReview: true,
    });

    const outcome = validateExtractedFinancialData(parsed);
    assert.equal(outcome.requiresReview, true);
    assert.ok(outcome.validationFlags.some((f) => f.code === "NON_FINANCIAL_DOCUMENT"));
    assert.ok(outcome.validationFlags.some((f) => f.code === "MISSING_MERCHANT"));
    assert.ok(outcome.validationFlags.some((f) => f.code === "MISSING_TOTAL"));
  });

  it("preserves exact decimal micro-units without float drift", () => {
    const a = parseDecimalToScaled("0.1");
    const b = parseDecimalToScaled("0.2");
    const c = parseDecimalToScaled("0.3");
    assert.ok(a !== null && b !== null && c !== null);
    assert.equal(a + b, c);
  });
});

describe("Authorized Category Resolution", () => {
  it("resolves exact categories, falls back to keyword hints or Uncategorized", () => {
    const exact = resolveAuthorizedCategory({
      suggestedCategory: "Travel",
      merchantName: "IndiGo",
      description: null,
      categories: SYNTHETIC_CATEGORIES,
    });
    assert.equal(exact.categoryId, "cat-travel");

    const hinted = resolveAuthorizedCategory({
      suggestedCategory: "Invented AI Category",
      merchantName: "Indian Oil Petrol Pump",
      description: null,
      categories: SYNTHETIC_CATEGORIES,
    });
    assert.equal(hinted.categoryId, "cat-fuel");

    const fallback = resolveAuthorizedCategory({
      suggestedCategory: "Unknown Stuff",
      merchantName: "ABC Enterprises",
      description: null,
      categories: SYNTHETIC_CATEGORIES,
    });
    assert.equal(fallback.categoryId, "cat-uncat");
  });
});
