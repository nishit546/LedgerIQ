# LedgerIQ Dashboard & Workspace Architecture

This document describes the authenticated workspace shell, dashboard query layer, financial calculation rules, and performance patterns implemented in Phase 05.

---

## 1. Workspace Layout

- **Server Boundary (`src/app/(workspace)/layout.tsx`):** Calls `requireAuthenticatedUser()` and `getCurrentUserProfile()`, then passes only non-sensitive display metadata (`fullName`, `email`, `initials`) into `WorkspaceShellClient`.
- **Collapsible Sidebar (`WorkspaceSidebar`):** Desktop sidebar supporting expanded (`240px`) and icon-only collapsed (`64px`) modes with `Tooltip` labels, active route highlighting, and `localStorage` persistence (`ledgeriq.sidebar.collapsed`).
- **Workspace Header (`WorkspaceHeader`):** Sidebar collapse toggle, mobile drawer trigger, route breadcrumbs, and `UserMenu` with account settings and POST `logoutAction`.
- **Mobile Navigation (`MobileNavigation`):** Accessible `dialog` drawer with `Escape` key dismissal and `MotionConfig reducedMotion="user"`.

---

## 2. Dashboard Query & Aggregation Architecture

All dashboard queries execute server-side via the request-scoped Supabase client (`createSupabaseServerClient()`), respecting Row Level Security (`auth.uid()`):

- `get_dashboard_summary` (PostgreSQL `SECURITY INVOKER` RPC)
- `get_expense_trend` (PostgreSQL `SECURITY INVOKER` RPC)
- `get_category_breakdown` (PostgreSQL `SECURITY INVOKER` RPC)
- `getReceiptStatusSummary`, `getRecentReceipts`, `getRecentExpenses`, `getRecentReports`, `getRecentActivity`

Queries are executed concurrently with `Promise.all()` in `src/app/(workspace)/dashboard/page.tsx`.

---

## 3. Financial Calculation & Currency Decisions

- **Database-Side Aggregation:** Verified expense totals, trend buckets, and category totals are aggregated in PostgreSQL using `NUMERIC(18,4)` rather than summing paginated client arrays in JavaScript floats.
- **Currency Isolation:** All financial summaries, trend charts, and category breakdowns filter by a single active currency (`currency` URL param, defaulting to `profiles.preferred_currency`).
- **Negative Transactions / Refunds:** Category breakdown suppresses percentage bars whenever negative refund/credit totals exist in the active range to avoid misleading percentages.
- **Missing vs. Zero:** Missing amounts on unverified receipts or expenses render as `Unavailable` rather than `₹0.00`.

---

## 4. Date Filtering

- Supported presets: `7d`, `30d`, `this_month` (default), `last_month`, `this_year`, `all_time`, and `custom` (`from` / `to`).
- Dates are resolved in the user's configured `profiles.timezone` (`Asia/Kolkata` default) and validated with Zod (`parseDashboardSearchParams()`).
- Trend granularity adapts automatically: `day` (`<= 35` days), `week` (`36–120` days), or `month` (`> 120` days / `all_time`).

---

## 5. Loading, Error Handling & Performance

- `src/app/(workspace)/loading.tsx` and `src/app/(workspace)/dashboard/loading.tsx` provide layout-matched skeletons.
- `src/app/(workspace)/error.tsx` provides a recoverable error boundary without exposing internal stack traces.
- Each dashboard section wraps its result in `SafeSectionResult<T>` so a single failed query renders an `ErrorState` or `Unavailable` rather than faking `0` or crashing unrelated sections.
- No OCR, Gemini, jsPDF, or ExcelJS libraries are imported into the workspace bundle.

---

## 6. Future Integration Points (Phases 06–09)

- `/receipts`: Multi-file upload queue & Gemini extraction pipeline (Phase 06–07).
- `/expenses`: Side-by-side receipt & expense verification workflow (Phase 08).
- `/reports`: PDF (`jsPDF`) and Excel (`ExcelJS`) export generation (Phase 09).
