-- ============================================================================
-- Phase 09: Professional Expense Report Generation, Snapshots & Export Storage
-- ============================================================================

-- 1. Extend reports table with configuration, immutable snapshot, and export states
ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS business_name TEXT,
  ADD COLUMN IF NOT EXISTS prepared_for TEXT,
  ADD COLUMN IF NOT EXISTS report_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS report_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS snapshot_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS template_version TEXT NOT NULL DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS csv_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS pdf_status TEXT NOT NULL DEFAULT 'not_generated',
  ADD COLUMN IF NOT EXISTS excel_status TEXT NOT NULL DEFAULT 'not_generated',
  ADD COLUMN IF NOT EXISTS csv_status TEXT NOT NULL DEFAULT 'not_generated',
  ADD COLUMN IF NOT EXISTS export_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS source_report_id UUID REFERENCES public.reports(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS finalized_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

ALTER TABLE public.reports
  DROP CONSTRAINT IF EXISTS chk_reports_pdf_status,
  DROP CONSTRAINT IF EXISTS chk_reports_excel_status,
  DROP CONSTRAINT IF EXISTS chk_reports_csv_status;

ALTER TABLE public.reports
  ADD CONSTRAINT chk_reports_pdf_status
    CHECK (pdf_status IN ('not_generated', 'generating', 'generated', 'failed')),
  ADD CONSTRAINT chk_reports_excel_status
    CHECK (excel_status IN ('not_generated', 'generating', 'generated', 'failed')),
  ADD CONSTRAINT chk_reports_csv_status
    CHECK (csv_status IN ('not_generated', 'generating', 'generated', 'failed'));

CREATE INDEX IF NOT EXISTS idx_reports_user_status
  ON public.reports (user_id, status, created_at DESC);

-- 2. Allow CSV files inside the private reports storage bucket
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv'
]
WHERE id = 'reports';

-- 3. Atomic per-user per-year report reference counter (LIQ-YYYY-NNNN)
CREATE TABLE IF NOT EXISTS public.report_number_counters (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_year INTEGER NOT NULL,
  last_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, report_year)
);

ALTER TABLE public.report_number_counters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own report counters" ON public.report_number_counters;
CREATE POLICY "Users can manage their own report counters"
  ON public.report_number_counters
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.generate_next_report_number(
  p_year INTEGER DEFAULT EXTRACT(YEAR FROM NOW())::INTEGER
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_seq INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to generate report number';
  END IF;

  INSERT INTO public.report_number_counters (user_id, report_year, last_seq)
  VALUES (v_user_id, p_year, 1)
  ON CONFLICT (user_id, report_year)
  DO UPDATE SET last_seq = public.report_number_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN format('LIQ-%s-%s', p_year, lpad(v_seq::TEXT, 4, '0'));
END;
$$;

-- 4. Prevent mutation of immutable snapshot fields once a report is finalized/archived
CREATE OR REPLACE FUNCTION public.prevent_finalized_report_snapshot_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN ('finalized', 'archived') THEN
    -- Disallow reverting to draft
    IF NEW.status = 'draft' THEN
      RAISE EXCEPTION 'Finalized or archived reports cannot be reverted to draft';
    END IF;

    -- Disallow modifying financial totals, snapshot, items scope, or identity
    IF NEW.report_number IS DISTINCT FROM OLD.report_number
      OR NEW.currency IS DISTINCT FROM OLD.currency
      OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
      OR NEW.total_tax IS DISTINCT FROM OLD.total_tax
      OR NEW.expense_count IS DISTINCT FROM OLD.expense_count
      OR NEW.period_start IS DISTINCT FROM OLD.period_start
      OR NEW.period_end IS DISTINCT FROM OLD.period_end
      OR NEW.report_snapshot IS DISTINCT FROM OLD.report_snapshot
      OR NEW.report_config IS DISTINCT FROM OLD.report_config
      OR NEW.finalized_at IS DISTINCT FROM OLD.finalized_at
      OR NEW.snapshot_version IS DISTINCT FROM OLD.snapshot_version
    THEN
      RAISE EXCEPTION 'Finalized report snapshot and financial totals are immutable';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_finalized_report_snapshot_mutation ON public.reports;
CREATE TRIGGER trg_prevent_finalized_report_snapshot_mutation
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_finalized_report_snapshot_mutation();

-- 5. Prevent deleting finalized or archived reports (preserve financial audit history)
CREATE OR REPLACE FUNCTION public.prevent_finalized_report_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Finalized or archived reports cannot be deleted; archive instead';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_finalized_report_delete ON public.reports;
CREATE TRIGGER trg_prevent_finalized_report_delete
  BEFORE DELETE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_finalized_report_delete();
