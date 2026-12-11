-- LedgerIQ Phase 03: Row Level Security (RLS) Policies
-- Enables RLS on all application tables and enforces strict user ownership.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ---------------------------------------------------------------------------
-- 2. categories
-- System categories (user_id IS NULL, is_default = true) are read-only for users.
-- ---------------------------------------------------------------------------
CREATE POLICY "Authenticated users can read default and own categories"
  ON public.categories FOR SELECT
  TO authenticated
  USING (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "Users can create their own custom categories"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND is_default = false);

CREATE POLICY "Users can update their own custom categories"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND is_default = false)
  WITH CHECK (user_id = auth.uid() AND is_default = false);

CREATE POLICY "Users can delete their own custom categories"
  ON public.categories FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() AND is_default = false);

-- ---------------------------------------------------------------------------
-- 3. receipts
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own receipts"
  ON public.receipts FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own receipts"
  ON public.receipts FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own receipts"
  ON public.receipts FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own receipts"
  ON public.receipts FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 4. processing_jobs
-- Users can read their own processing history; mutations are restricted to
-- trusted server-side operations (service role).
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own processing jobs"
  ON public.processing_jobs FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 5. expenses
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own expenses"
  ON public.expenses FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own expenses"
  ON public.expenses FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own expenses"
  ON public.expenses FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own expenses"
  ON public.expenses FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 6. expense_items
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own expense items"
  ON public.expense_items FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own expense items"
  ON public.expense_items FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own expense items"
  ON public.expense_items FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own expense items"
  ON public.expense_items FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 7. reports
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own reports"
  ON public.reports FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own draft reports"
  ON public.reports FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'draft');

CREATE POLICY "Users can update their own reports"
  ON public.reports FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own draft reports"
  ON public.reports FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() AND status = 'draft');

-- ---------------------------------------------------------------------------
-- 8. report_items
-- Finalized/archived report items are additionally protected by database triggers.
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own report items"
  ON public.report_items FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert items into their own draft reports"
  ON public.report_items FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.reports r
      WHERE r.id = report_id
        AND r.user_id = auth.uid()
        AND r.status = 'draft'
    )
  );

CREATE POLICY "Users can delete items from their own draft reports"
  ON public.report_items FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.reports r
      WHERE r.id = report_id
        AND r.user_id = auth.uid()
        AND r.status = 'draft'
    )
  );

-- ---------------------------------------------------------------------------
-- 9. activity_logs
-- Audit logs are append-only via trusted server-side operations; users can read
-- their own history but cannot rewrite or delete historical entries.
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view their own activity logs"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
