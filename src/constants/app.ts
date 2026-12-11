export const APP_CONFIG = {
  name: "LedgerIQ",
  tagline: "Intelligence behind every expense.",
  problemStatement: "Turn a pile of receipts into a finished expense report.",
  description:
    "AI-powered expense automation and financial management platform that extracts receipt data, categorizes expenses, detects duplicates, and generates audit-ready reports.",
  version: "0.1.0",
  routes: {
    home: "/",
    login: "/login",
    register: "/register",
    forgotPassword: "/forgot-password",
    resetPassword: "/reset-password",
    verifyEmail: "/verify-email",
    authCallback: "/auth/callback",
    authConfirm: "/auth/confirm",
    dashboard: "/dashboard",
    receipts: "/receipts",
    expenses: "/expenses",
    reports: "/reports",
    analytics: "/analytics",
    settings: "/settings",
    health: "/api/health",
  },
} as const;

export const CURRENCY_DEFAULTS = {
  code: "INR",
  locale: "en-IN",
} as const;

export const SUPPORTED_CURRENCIES = [
  { code: "INR", label: "INR — Indian Rupee (₹)" },
  { code: "USD", label: "USD — US Dollar ($)" },
  { code: "EUR", label: "EUR — Euro (€)" },
  { code: "GBP", label: "GBP — British Pound (£)" },
  { code: "SGD", label: "SGD — Singapore Dollar (S$)" },
  { code: "AED", label: "AED — UAE Dirham (AED)" },
] as const;

export const SUPPORTED_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Singapore",
  "Asia/Dubai",
] as const;

export const PROCESSING_LIMITS = {
  maxConcurrentReceipts: 3,
  maxUploadSizeBytes: 10 * 1024 * 1024, // 10 MB
} as const;
