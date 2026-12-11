-- LedgerIQ Phase 03: Indexes, Integrity Constraints, and Financial Triggers

-- ---------------------------------------------------------------------------
-- 1. Check constraints for financial & domain integrity
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD CONSTRAINT chk_profiles_currency
    CHECK (char_length(preferred_currency) = 3 AND preferred_currency = upper(preferred_currency));

ALTER TABLE public.categories
  ADD CONSTRAINT chk_categories_ownership_default
    CHECK (
      (is_default = true AND user_id IS NULL)
      OR (is_default = false AND user_id IS NOT NULL)
    ),
  ADD CONSTRAINT chk_categories_name_nonempty
    CHECK (length(btrim(name)) > 0);

ALTER TABLE public.receipts
  ADD CONSTRAINT chk_receipts_file_size_positive
    CHECK (file_size > 0),
  ADD CONSTRAINT chk_receipts_page_count_positive
    CHECK (page_count IS NULL OR page_count > 0),
  ADD CONSTRAINT chk_receipts_no_self_duplicate
    CHECK (duplicate_of IS NULL OR duplicate_of <> id);

ALTER TABLE public.processing_jobs
  ADD CONSTRAINT chk_processing_jobs_attempt_positive
    CHECK (attempt_number >= 1),
  ADD CONSTRAINT chk_processing_jobs_progress_range
    CHECK (progress IS NULL OR (progress >= 0 AND progress <= 100)),
  ADD CONSTRAINT chk_processing_jobs_time_nonneg
    CHECK (processing_time_ms IS NULL OR processing_time_ms >= 0);

ALTER TABLE public.expenses
  ADD CONSTRAINT chk_expenses_currency
    CHECK (char_length(currency) = 3 AND currency = upper(currency)),
  ADD CONSTRAINT chk_expenses_verified_required_fields
    CHECK (
      status <> 'verified'
      OR (
        merchant_name IS NOT NULL
        AND length(btrim(merchant_name)) > 0
        AND transaction_date IS NOT NULL
        AND total_amount IS NOT NULL
      )
    );

ALTER TABLE public.expense_items
  ADD CONSTRAINT chk_expense_items_position_nonneg
    CHECK (position >= 0),
  ADD CONSTRAINT chk_expense_items_name_nonempty
    CHECK (length(btrim(item_name)) > 0);

ALTER TABLE public.reports
  ADD CONSTRAINT chk_reports_currency
    CHECK (char_length(currency) = 3 AND currency = upper(currency)),
  ADD CONSTRAINT chk_reports_expense_count_nonneg
    CHECK (expense_count >= 0),
  ADD CONSTRAINT chk_reports_period_valid
    CHECK (period_start IS NULL OR period_end IS NULL OR period_end >= period_start);

-- ---------------------------------------------------------------------------
-- 2. Unique indexes for category names per ownership scope
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX uq_categories_system_name
  ON public.categories (lower(name))
  WHERE user_id IS NULL;

CREATE UNIQUE INDEX uq_categories_user_name
  ON public.categories (user_id, lower(name))
  WHERE user_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. Query-pattern & foreign-key indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_receipts_user_uploaded_at
  ON public.receipts (user_id, uploaded_at DESC);

CREATE INDEX idx_receipts_user_status
  ON public.receipts (user_id, status);

CREATE INDEX idx_receipts_user_file_hash
  ON public.receipts (user_id, file_hash)
  WHERE file_hash IS NOT NULL;

CREATE INDEX idx_expenses_user_transaction_date
  ON public.expenses (user_id, transaction_date DESC);

CREATE INDEX idx_expenses_user_category
  ON public.expenses (user_id, category_id);

CREATE INDEX idx_expenses_user_status
  ON public.expenses (user_id, status);

CREATE INDEX idx_expenses_receipt_id
  ON public.expenses (receipt_id)
  WHERE receipt_id IS NOT NULL;

CREATE INDEX idx_expense_items_expense_position
  ON public.expense_items (expense_id, position);

CREATE INDEX idx_processing_jobs_receipt_created
  ON public.processing_jobs (receipt_id, created_at DESC);

-- Prevent multiple concurrent active jobs for the same receipt.
CREATE UNIQUE INDEX uq_processing_jobs_active_receipt
  ON public.processing_jobs (receipt_id)
  WHERE status IN ('pending', 'processing');

CREATE INDEX idx_reports_user_created_at
  ON public.reports (user_id, created_at DESC);

CREATE INDEX idx_report_items_report_id
  ON public.report_items (report_id);

CREATE INDEX idx_report_items_expense_id
  ON public.report_items (expense_id);

CREATE INDEX idx_activity_logs_user_created_at
  ON public.activity_logs (user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. Ownership & Finalized Report Integrity Triggers
-- ---------------------------------------------------------------------------

-- Ensure an expense only references a system category or a category owned by the same user.
CREATE OR REPLACE FUNCTION public.enforce_expense_category_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_cat_owner UUID;
BEGIN
  IF NEW.category_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT user_id INTO v_cat_owner
  FROM public.categories
  WHERE id = NEW.category_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced category does not exist';
  END IF;

  IF v_cat_owner IS NOT NULL AND v_cat_owner <> NEW.user_id THEN
    RAISE EXCEPTION 'Cannot reference another user''s category';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_expenses_category_ownership
  BEFORE INSERT OR UPDATE OF category_id, user_id ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_expense_category_ownership();

-- Recalculate draft report totals deterministically from report_items.
CREATE OR REPLACE FUNCTION public.recalculate_draft_report_totals(p_report_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_status public.report_status;
  v_total NUMERIC(18, 4);
  v_tax NUMERIC(18, 4);
  v_count INTEGER;
BEGIN
  SELECT status INTO v_status
  FROM public.reports
  WHERE id = p_report_id;

  IF NOT FOUND OR v_status <> 'draft' THEN
    RETURN;
  END IF;

  SELECT
    COALESCE(SUM(ri.amount), 0),
    COALESCE(SUM(COALESCE(e.tax_amount, 0)), 0),
    COUNT(*)::INTEGER
  INTO v_total, v_tax, v_count
  FROM public.report_items ri
  JOIN public.expenses e ON e.id = ri.expense_id
  WHERE ri.report_id = p_report_id;

  UPDATE public.reports
  SET
    total_amount = v_total,
    total_tax = v_tax,
    expense_count = v_count
  WHERE id = p_report_id;
END;
$$;

-- Guard report_items against modifications once a report is finalized or archived.
CREATE OR REPLACE FUNCTION public.guard_report_items_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_report_id UUID;
  v_status public.report_status;
BEGIN
  v_report_id := COALESCE(NEW.report_id, OLD.report_id);

  SELECT status INTO v_status
  FROM public.reports
  WHERE id = v_report_id;

  IF v_status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Cannot modify report items of a % report', v_status;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_report_items_guard_finalized
  BEFORE INSERT OR UPDATE OR DELETE ON public.report_items
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_report_items_mutation();

CREATE OR REPLACE FUNCTION public.sync_report_totals_after_item_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.recalculate_draft_report_totals(COALESCE(NEW.report_id, OLD.report_id));
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_report_items_sync_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.report_items
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_report_totals_after_item_change();

-- Enforce valid report finalization:
-- 1) Requires at least one item and all items must be verified expenses.
-- 2) Computes deterministic totals from report_items on draft -> finalized.
-- 3) Freezes immutable expense_snapshot values on report_items.
-- 4) Prevents altering financial fields once finalized/archived.
CREATE OR REPLACE FUNCTION public.enforce_report_finalization()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_unverified_count INTEGER;
  v_total NUMERIC(18, 4);
  v_tax NUMERIC(18, 4);
  v_count INTEGER;
BEGIN
  IF OLD.status IN ('finalized', 'archived') THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.currency IS DISTINCT FROM OLD.currency
      OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
      OR NEW.total_tax IS DISTINCT FROM OLD.total_tax
      OR NEW.expense_count IS DISTINCT FROM OLD.expense_count
      OR (OLD.status = 'archived' AND NEW.status <> 'archived')
      OR (OLD.status = 'finalized' AND NEW.status = 'draft') THEN
      RAISE EXCEPTION 'Finalized or archived report financial data cannot be modified';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'draft' AND NEW.status = 'finalized' THEN
    SELECT COUNT(*)::INTEGER INTO v_count
    FROM public.report_items
    WHERE report_id = NEW.id;

    IF v_count = 0 THEN
      RAISE EXCEPTION 'Cannot finalize an empty expense report';
    END IF;

    SELECT COUNT(*)::INTEGER INTO v_unverified_count
    FROM public.report_items ri
    JOIN public.expenses e ON e.id = ri.expense_id
    WHERE ri.report_id = NEW.id
      AND e.status <> 'verified';

    IF v_unverified_count > 0 THEN
      RAISE EXCEPTION 'All report expenses must be verified before finalization';
    END IF;

    -- Freeze immutable snapshots on report_items at finalization time.
    UPDATE public.report_items ri
    SET
      amount = e.total_amount,
      expense_snapshot = jsonb_build_object(
        'expense_id', e.id,
        'merchant_name', e.merchant_name,
        'merchant_address', e.merchant_address,
        'receipt_number', e.receipt_number,
        'transaction_date', e.transaction_date,
        'category_id', e.category_id,
        'currency', e.currency,
        'subtotal', e.subtotal,
        'tax_amount', e.tax_amount,
        'discount_amount', e.discount_amount,
        'total_amount', e.total_amount,
        'payment_method', e.payment_method,
        'verified_at', e.verified_at
      )
    FROM public.expenses e
    WHERE ri.report_id = NEW.id
      AND ri.expense_id = e.id;

    SELECT
      COALESCE(SUM(ri.amount), 0),
      COALESCE(SUM(COALESCE(e.tax_amount, 0)), 0),
      COUNT(*)::INTEGER
    INTO v_total, v_tax, v_count
    FROM public.report_items ri
    JOIN public.expenses e ON e.id = ri.expense_id
    WHERE ri.report_id = NEW.id;

    NEW.total_amount := v_total;
    NEW.total_tax := v_tax;
    NEW.expense_count := v_count;
    NEW.generated_at := COALESCE(NEW.generated_at, now());
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reports_enforce_finalization
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_report_finalization();
