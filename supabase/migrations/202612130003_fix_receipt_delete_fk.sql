-- ============================================================================
-- Phase 12 Bug Fix: Fix Composite FK ON DELETE SET NULL on expenses(receipt_id)
-- ============================================================================
-- Previously, `fk_expenses_receipt_owner` used `ON DELETE SET NULL` on the
-- composite key `(receipt_id, user_id)`, causing PostgreSQL to attempt setting
-- `expenses.user_id = NULL` when a receipt is deleted (error 23502 NOT NULL).
-- PostgreSQL 15+ supports column-specific `ON DELETE SET NULL (receipt_id)`,
-- which detaches `receipt_id` while preserving `expenses.user_id` and RLS.

ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS fk_expenses_receipt_owner;

ALTER TABLE public.expenses
  ADD CONSTRAINT fk_expenses_receipt_owner
  FOREIGN KEY (receipt_id, user_id)
  REFERENCES public.receipts(id, user_id)
  ON DELETE SET NULL (receipt_id);
