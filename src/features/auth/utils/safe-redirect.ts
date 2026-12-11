import { APP_CONFIG } from "@/constants/app";

/**
 * Validates that a redirect target is a safe, relative internal path.
 * Rejects protocol-relative URLs (//evil.com), external URLs, backslashes,
 * and control characters to prevent open-redirect vulnerabilities.
 */
export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback: string = APP_CONFIG.routes.dashboard
): string {
  if (!candidate) {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
