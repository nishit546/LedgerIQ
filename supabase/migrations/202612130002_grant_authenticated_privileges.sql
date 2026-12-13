-- ============================================================================
-- Phase 10.5 Integration Fix: Least-Privilege Grants for `authenticated`
-- ============================================================================
-- PostgreSQL RLS policies filter rows, but `authenticated` also requires
-- explicit schema, table, and RPC execution privileges when tables are created
-- via migrations without default schema grants.
-- Security invariants preserved:
--   1. `anon` receives no table or RPC privileges on private financial data.
--   2. `activity_logs` is SELECT-only (append-only via `log_user_activity`).
--   3. `expense_revisions` is SELECT + INSERT only (no UPDATE/DELETE).
--   4. Only specific application RPCs receive `EXECUTE` for `authenticated`.

GRANT USAGE ON SCHEMA public TO authenticated;

-- User profile (created by auth.users trigger; user can view & update own row)
GRANT SELECT, UPDATE ON public.profiles TO authenticated;

-- Core user-owned & system-shared tables (governed by RLS policies)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.categories,
  public.receipts,
  public.processing_jobs,
  public.expenses,
  public.expense_items,
  public.expense_duplicate_candidates,
  public.reports,
  public.report_items,
  public.report_number_counters,
  public.analytics_insights
TO authenticated;

-- Immutable / append-only audit tables
GRANT SELECT, INSERT ON public.expense_revisions TO authenticated;
GRANT SELECT ON public.activity_logs TO authenticated;

-- Sequences
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Explicit RPC execution grants (least-privilege; excludes trigger functions)
GRANT EXECUTE ON FUNCTION
  public.log_user_activity(TEXT, UUID, TEXT, JSONB),
  public.get_dashboard_summary(VARCHAR, DATE, DATE, TIMESTAMPTZ, TIMESTAMPTZ),
  public.get_expense_trend(VARCHAR, DATE, DATE, TEXT),
  public.get_category_breakdown(VARCHAR, DATE, DATE),
  public.acquire_processing_job(UUID, TEXT, TEXT, TEXT, INTEGER),
  public.complete_processing_job(UUID, UUID, public.receipt_status, TEXT, JSONB, JSONB, INTEGER, JSONB, JSONB),
  public.fail_processing_job(UUID, UUID, TEXT, TEXT, INTEGER),
  public.generate_next_report_number(INTEGER),
  public.recalculate_draft_report_totals(UUID)
TO authenticated;
