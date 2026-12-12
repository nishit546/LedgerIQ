const LEGAL_SUFFIXES =
  /\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llc|inc\.?|corp\.?|corporation|llp|co\.?)\b/gi;

/**
 * Normalizes a merchant name for search and duplicate candidate comparison
 * while keeping the original merchant_name intact for display and reporting.
 */
export function normalizeMerchantName(
  raw: string | null | undefined
): string | null {
  if (!raw) return null;
  const normalized = raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(LEGAL_SUFFIXES, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return normalized.length > 0 ? normalized : null;
}
