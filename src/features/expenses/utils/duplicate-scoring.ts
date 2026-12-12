import Decimal from "decimal.js";
import { normalizeMerchantName } from "./merchant-normalization";
import { combinedMerchantSimilarity } from "./string-similarity";

export const DUPLICATE_THRESHOLDS = {
  possibleDuplicateScore: 60,
  highSimilarityScore: 75,
  maxDateDiffDays: 2,
} as const;

export interface DuplicateComparisonInput {
  merchantName: string | null;
  transactionDate: string | null;
  currency: string | null;
  totalAmount: number | string | null;
  receiptNumber: string | null;
}

export type DuplicateLabel =
  | "high_similarity"
  | "possible_duplicate"
  | "insufficient_evidence";

export interface DuplicateScoreResult {
  score: number;
  label: DuplicateLabel;
  signals: string[];
  explanation: string;
}

function dayDiffAbs(dateA: string, dateB: string): number | null {
  const a = Date.parse(`${dateA}T00:00:00Z`);
  const b = Date.parse(`${dateB}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round(Math.abs(a - b) / (1000 * 60 * 60 * 24));
}

/**
 * Explainable multi-signal heuristic for transaction-level duplicate detection.
 * Missing fields never count as matches, and multiple independent signals are
 * required before flagging a candidate.
 */
export function scoreDuplicateCandidate(
  source: DuplicateComparisonInput,
  candidate: DuplicateComparisonInput
): DuplicateScoreResult {
  let score = 0;
  const signals: string[] = [];

  // 1. Merchant similarity (up to 25 pts)
  const normA = normalizeMerchantName(source.merchantName);
  const normB = normalizeMerchantName(candidate.merchantName);
  if (normA && normB) {
    const sim = combinedMerchantSimilarity(normA, normB);
    if (sim >= 0.95) {
      score += 25;
      signals.push("exact_merchant");
    } else if (sim >= 0.78) {
      score += Math.round(sim * 25);
      signals.push("similar_merchant");
    }
  }

  // 2. Matching amount & currency (up to 30 pts)
  if (
    source.currency &&
    candidate.currency &&
    source.currency.toUpperCase() === candidate.currency.toUpperCase() &&
    source.totalAmount !== null &&
    candidate.totalAmount !== null
  ) {
    try {
      const amtA = new Decimal(source.totalAmount);
      const amtB = new Decimal(candidate.totalAmount);
      const diff = amtA.minus(amtB).abs();
      if (diff.lte(new Decimal("0.01"))) {
        score += 30;
        signals.push("matching_amount_currency");
      }
    } catch {
      // Ignore invalid decimal inputs
    }
  }

  // 3. Matching transaction date (up to 20 pts)
  if (source.transactionDate && candidate.transactionDate) {
    const diffDays = dayDiffAbs(source.transactionDate, candidate.transactionDate);
    if (diffDays === 0) {
      score += 20;
      signals.push("exact_date");
    } else if (
      diffDays !== null &&
      diffDays <= DUPLICATE_THRESHOLDS.maxDateDiffDays
    ) {
      score += 10;
      signals.push("nearby_date");
    }
  }

  // 4. Matching receipt or invoice number (up to 25 pts)
  const recA = source.receiptNumber?.trim().toLowerCase();
  const recB = candidate.receiptNumber?.trim().toLowerCase();
  if (recA && recB && recA === recB) {
    score += 25;
    signals.push("matching_receipt_number");
  }

  // Require at least 2 independent signals so merchant+date alone or
  // amount alone doesn't trigger false positives unnecessarily.
  const hasEnoughSignals = signals.length >= 2;
  let label: DuplicateLabel = "insufficient_evidence";
  if (hasEnoughSignals && score >= DUPLICATE_THRESHOLDS.highSimilarityScore) {
    label = "high_similarity";
  } else if (
    hasEnoughSignals &&
    score >= DUPLICATE_THRESHOLDS.possibleDuplicateScore
  ) {
    label = "possible_duplicate";
  }

  const readableSignals = signals.map((s) => s.replaceAll("_", " "));
  const explanation =
    label === "insufficient_evidence"
      ? "Insufficient matching signals for duplicate classification."
      : `Matched on: ${readableSignals.join(", ")} (score ${score}/100).`;

  return {
    score,
    label,
    signals,
    explanation,
  };
}
