# LedgerIQ Advanced Analytics & Financial Intelligence (Phase 10)

## Overview

Phase 10 delivers the authenticated `/analytics` workspace with multi-period financial intelligence, operational receipt-pipeline metrics, statistical anomaly detection, explainable insights, and filter-aware exports.

---

## Financial Inclusion & Calculation Rules

- **Authoritative Financial Metrics:** Include only `status = 'verified'` expenses in the selected ISO currency (`expenses` table), excluding `draft`, `needs_review`, `rejected`, and confirmed duplicate records.
- **No Double Counting:** Report totals are never added to verified expense totals.
- **Decimal Safety:** All monetary aggregations use `decimal.js` (`ROUND_HALF_UP`, 2 decimal places).
- **Refund & Negative Handling:** Refunds are preserved with signed totals; category share percentages are omitted when negative totals exist so percentages remain mathematically valid.
- **Tax Completeness:** Missing (`NULL`) tax values are counted separately (`expensesMissingTax`) rather than treated as `0`.

---

## Period-over-Period Comparison (`period-comparison.ts`)

- Supports `7d`, `30d`, `90d`, `this_month`, `last_month`, `this_quarter`, `this_year`, `last_year`, `all_time`, and `custom`.
- Incomplete current periods (such as `this_month`) support like-for-like day-matched comparisons (`Dec 1–13` vs `Nov 1–13`).
- Zero-denominator baselines return `percentChange: null` with a human-readable explanation rather than `Infinity`.

---

## Statistical Anomaly Detection (`anomaly-rules.ts`, `statistical-analysis.ts`)

- **Individual Transaction Outliers:** Evaluated using robust statistics (**Median + 3.5×MAD** and **Q3 + 2×IQR**, excluding the target transaction from its baseline). Requires at least **8 comparable historical transactions** (same category preferred).
- **Category & Total Spending Spikes:** Flagged when current period spending exceeds `1.5x` (category) or `1.4x` (total) of a non-zero comparison period.
- **Recurring Patterns:** Identifies 3+ occurrences with matching normalized merchant, currency, and ±5% amounts spaced ~7, ~30, or ~90 days apart without labeling them as duplicates.
- **Persistence:** User acknowledgements (`active`, `reviewed`, `dismissed`) are stored in `analytics_insights` keyed by `(user_id, insight_fingerprint)` with RLS. Dismissing an anomaly does not alter expense verification status.

---

## Insights & Optional Gemini Summary

- `insights.service.ts` produces 3–5 prioritized, deterministic insights grounded in computed aggregates.
- `POST /api/analytics/summary` optionally summarizes precomputed aggregates via Gemini (or falls back deterministically if `GEMINI_API_KEY` is not configured). Raw receipt documents are never sent to Gemini for analytics summaries.

---

## Export & Privacy

- `POST /api/analytics/export` exports active-filtered analytics in **CSV**, **Excel (.xlsx)**, or **PDF** using `analytics-export.service.ts` with spreadsheet formula-injection neutralization and `Cache-Control: private, no-store`.
