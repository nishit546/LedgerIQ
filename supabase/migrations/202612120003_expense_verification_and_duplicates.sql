-- LedgerIQ Phase 08: Expense Verification, Optimistic Concurrency & Duplicate Candidates

-- ---------------------------------------------------------------------------
-- 1. Extend expenses with optimistic revision, normalized merchant, and
--    verification/rejection metadata.
-- ---------------------------------------------------------------------------
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS normalized_merchant TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS verification_metadata JSONB,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'ai_extraction';

ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS chk_expenses_revision_positive,
  ADD CONSTRAINT chk_expenses_revision_positive CHECK (revision >= 1);

ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS chk_expenses_source,
  ADD CONSTRAINT chk_expenses_source CHECK (source IN ('ai_extraction', 'manual'));

CREATE INDEX IF NOT EXISTS idx_expenses_user_norm_merchant
  ON public.expenses (user_id, normalized_merchant)
  WHERE normalized_merchant IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_expenses_user_receipt_number
  ON public.expenses (user_id, lower(receipt_number))
  WHERE receipt_number IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Table: expense_duplicate_candidates
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_duplicate_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expense_id UUID NOT NULL,
  candidate_expense_id UUID NOT NULL,
  similarity_score INTEGER NOT NULL,
  detection_method TEXT NOT NULL,
  matching_signals JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  resolution_reason TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_dup_candidates_not_self
    CHECK (expense_id <> candidate_expense_id),
  CONSTRAINT chk_dup_candidates_score_range
    CHECK (similarity_score >= 0 AND similarity_score <= 100),
  CONSTRAINT chk_dup_candidates_status
    CHECK (status IN ('pending', 'confirmed_duplicate', 'dismissed')),
  CONSTRAINT fk_dup_candidates_expense_owner
    FOREIGN KEY (expense_id, user_id)
    REFERENCES public.expenses(id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_dup_candidates_target_owner
    FOREIGN KEY (candidate_expense_id, user_id)
    REFERENCES public.expenses(id, user_id)
    ON DELETE CASCADE
);

-- Prevent duplicate unordered expense pairs (A,B) and (B,A).
CREATE UNIQUE INDEX IF NOT EXISTS uq_dup_candidates_unordered_pair
  ON public.expense_duplicate_candidates (
    LEAST(expense_id, candidate_expense_id),
    GREATEST(expense_id, candidate_expense_id)
  );

CREATE INDEX IF NOT EXISTS idx_dup_candidates_user_status
  ON public.expense_duplicate_candidates (user_id, status);

CREATE TRIGGER trg_dup_candidates_updated_at
  BEFORE UPDATE ON public.expense_duplicate_candidates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.expense_duplicate_candidates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own duplicate candidates"
  ON public.expense_duplicate_candidates FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own duplicate candidates"
  ON public.expense_duplicate_candidates FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own duplicate candidates"
  ON public.expense_duplicate_candidates FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own duplicate candidates"
  ON public.expense_duplicate_candidates FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Table: expense_revisions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expense_id UUID NOT NULL,
  revision INTEGER NOT NULL,
  action TEXT NOT NULL,
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_expense_revisions_owner
    FOREIGN KEY (expense_id, user_id)
    REFERENCES public.expenses(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_expense_revisions_expense_created
  ON public.expense_revisions (expense_id, created_at DESC);

ALTER TABLE public.expense_revisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own expense revisions"
  ON public.expense_revisions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own expense revisions"
  ON public.expense_revisions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());
