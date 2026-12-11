-- LedgerIQ Phase 05: Dashboard PostgreSQL Aggregation Functions
-- Uses SECURITY INVOKER so Row Level Security (auth.uid()) is always enforced.

CREATE OR REPLACE FUNCTION public.get_dashboard_summary(
  p_currency VARCHAR(3),
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL,
  p_start_ts TIMESTAMPTZ DEFAULT NULL,
  p_end_ts TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  verified_total NUMERIC(18, 4),
  verified_count BIGINT,
  needs_review_count BIGINT,
  total_receipts BIGINT,
  finalized_reports BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    COALESCE((
      SELECT SUM(e.total_amount)
      FROM public.expenses e
      WHERE e.user_id = auth.uid()
        AND e.status = 'verified'
        AND e.currency = p_currency
        AND (p_start_date IS NULL OR e.transaction_date >= p_start_date)
        AND (p_end_date IS NULL OR e.transaction_date <= p_end_date)
    ), 0)::NUMERIC(18, 4) AS verified_total,
    (
      SELECT COUNT(*)
      FROM public.expenses e
      WHERE e.user_id = auth.uid()
        AND e.status = 'verified'
        AND e.currency = p_currency
        AND (p_start_date IS NULL OR e.transaction_date >= p_start_date)
        AND (p_end_date IS NULL OR e.transaction_date <= p_end_date)
    ) AS verified_count,
    (
      SELECT COUNT(*)
      FROM public.expenses e
      WHERE e.user_id = auth.uid()
        AND e.status IN ('draft', 'needs_review')
        AND (p_start_date IS NULL OR e.transaction_date IS NULL OR e.transaction_date >= p_start_date)
        AND (p_end_date IS NULL OR e.transaction_date IS NULL OR e.transaction_date <= p_end_date)
    ) AS needs_review_count,
    (
      SELECT COUNT(*)
      FROM public.receipts r
      WHERE r.user_id = auth.uid()
        AND (p_start_ts IS NULL OR r.uploaded_at >= p_start_ts)
        AND (p_end_ts IS NULL OR r.uploaded_at <= p_end_ts)
    ) AS total_receipts,
    (
      SELECT COUNT(*)
      FROM public.reports rp
      WHERE rp.user_id = auth.uid()
        AND rp.status = 'finalized'
        AND (p_start_ts IS NULL OR rp.created_at >= p_start_ts)
        AND (p_end_ts IS NULL OR rp.created_at <= p_end_ts)
    ) AS finalized_reports;
$$;

CREATE OR REPLACE FUNCTION public.get_expense_trend(
  p_currency VARCHAR(3),
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL,
  p_granularity TEXT DEFAULT 'day'
)
RETURNS TABLE (
  bucket_date DATE,
  total_amount NUMERIC(18, 4),
  expense_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    CASE
      WHEN p_granularity = 'month' THEN date_trunc('month', e.transaction_date)::DATE
      WHEN p_granularity = 'week' THEN date_trunc('week', e.transaction_date)::DATE
      ELSE e.transaction_date
    END AS bucket_date,
    COALESCE(SUM(e.total_amount), 0)::NUMERIC(18, 4) AS total_amount,
    COUNT(*)::BIGINT AS expense_count
  FROM public.expenses e
  WHERE e.user_id = auth.uid()
    AND e.status = 'verified'
    AND e.currency = p_currency
    AND e.transaction_date IS NOT NULL
    AND (p_start_date IS NULL OR e.transaction_date >= p_start_date)
    AND (p_end_date IS NULL OR e.transaction_date <= p_end_date)
  GROUP BY 1
  ORDER BY 1 ASC;
$$;

CREATE OR REPLACE FUNCTION public.get_category_breakdown(
  p_currency VARCHAR(3),
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS TABLE (
  category_id UUID,
  category_name TEXT,
  category_color TEXT,
  total_amount NUMERIC(18, 4),
  expense_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    e.category_id,
    COALESCE(c.name, 'Uncategorized') AS category_name,
    COALESCE(c.color, '#64748B') AS category_color,
    COALESCE(SUM(e.total_amount), 0)::NUMERIC(18, 4) AS total_amount,
    COUNT(*)::BIGINT AS expense_count
  FROM public.expenses e
  LEFT JOIN public.categories c ON c.id = e.category_id
  WHERE e.user_id = auth.uid()
    AND e.status = 'verified'
    AND e.currency = p_currency
    AND (p_start_date IS NULL OR e.transaction_date >= p_start_date)
    AND (p_end_date IS NULL OR e.transaction_date <= p_end_date)
  GROUP BY e.category_id, c.name, c.color
  ORDER BY total_amount DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_dashboard_summary(VARCHAR, DATE, DATE, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_expense_trend(VARCHAR, DATE, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_category_breakdown(VARCHAR, DATE, DATE) TO authenticated;
