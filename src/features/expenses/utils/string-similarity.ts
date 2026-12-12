/**
 * Computes normalized Levenshtein similarity in [0, 1].
 */
export function levenshteinSimilarity(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  if (a === b) return 1;

  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j - 1], dp[j]);
      }
      prev = temp;
    }
  }

  const maxLen = Math.max(m, n);
  return maxLen === 0 ? 1 : Math.max(0, 1 - dp[n] / maxLen);
}

/**
 * Computes Jaccard token similarity in [0, 1].
 */
export function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.split(/\s+/).filter(Boolean));
  const tokensB = new Set(b.split(/\s+/).filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function combinedMerchantSimilarity(a: string, b: string): number {
  const lev = levenshteinSimilarity(a, b);
  const tok = tokenSimilarity(a, b);
  return Math.max(lev, tok * 0.9 + lev * 0.1);
}
