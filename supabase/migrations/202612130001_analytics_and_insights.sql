-- ============================================================================
-- Phase 10: Advanced Analytics, Anomaly Acknowledgements & Performance Indexes
-- ============================================================================

-- 1. Analytics insights & anomaly acknowledgement persistence
CREATE TABLE IF NOT EXISTS public.analytics_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  insight_type TEXT NOT NULL,
  entity_id UUID,
  insight_fingerprint TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'reviewed', 'dismissed')),
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_analytics_insights_user_fingerprint
    UNIQUE (user_id, insight_fingerprint)
);

DROP TRIGGER IF EXISTS trg_analytics_insights_updated_at ON public.analytics_insights;
CREATE TRIGGER trg_analytics_insights_updated_at
  BEFORE UPDATE ON public.analytics_insights
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.analytics_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own analytics insights" ON public.analytics_insights;
CREATE POLICY "Users can manage their own analytics insights"
  ON public.analytics_insights
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 2. Analytics query indexes
CREATE INDEX IF NOT EXISTS idx_expenses_analytics_verified
  ON public.expenses (user_id, status, currency, transaction_date DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_analytics_merchant
  ON public.expenses (user_id, status, normalized_merchant)
  WHERE normalized_merchant IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_processing_jobs_user_created
  ON public.processing_jobs (user_id, created_at DESC, status);
