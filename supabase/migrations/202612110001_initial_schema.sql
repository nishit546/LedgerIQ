-- LedgerIQ Phase 03: Initial PostgreSQL Schema
-- Creates enums, core tables, composite ownership keys, and profile bootstrap trigger.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------
CREATE TYPE public.receipt_status AS ENUM (
  'uploaded',
  'queued',
  'processing',
  'extracted',
  'needs_review',
  'verified',
  'failed',
  'duplicate'
);

CREATE TYPE public.processing_status AS ENUM (
  'pending',
  'processing',
  'completed',
  'failed',
  'cancelled'
);

CREATE TYPE public.expense_status AS ENUM (
  'draft',
  'needs_review',
  'verified',
  'rejected'
);

CREATE TYPE public.report_status AS ENUM (
  'draft',
  'finalized',
  'archived'
);

-- ---------------------------------------------------------------------------
-- 2. Shared updated_at trigger function
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Table: profiles
-- ---------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  preferred_currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a profile when a new auth user signs up.
-- Wrapped in an exception handler so profile creation never blocks auth registration.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Profile creation failed for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 4. Table: categories
-- ---------------------------------------------------------------------------
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Table: receipts
-- ---------------------------------------------------------------------------
CREATE TABLE public.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_hash TEXT,
  page_count INTEGER,
  status public.receipt_status NOT NULL DEFAULT 'uploaded',
  raw_ocr_text TEXT,
  extracted_data JSONB,
  extraction_metadata JSONB,
  duplicate_of UUID REFERENCES public.receipts(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_receipts_id_user UNIQUE (id, user_id)
);

CREATE TRIGGER trg_receipts_updated_at
  BEFORE UPDATE ON public.receipts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Table: processing_jobs
-- ---------------------------------------------------------------------------
CREATE TABLE public.processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receipt_id UUID NOT NULL,
  status public.processing_status NOT NULL DEFAULT 'pending',
  processing_method TEXT,
  provider TEXT,
  model_name TEXT,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  progress INTEGER,
  processing_time_ms INTEGER,
  error_code TEXT,
  error_message TEXT,
  metadata JSONB,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_processing_jobs_receipt_owner
    FOREIGN KEY (receipt_id, user_id)
    REFERENCES public.receipts(id, user_id)
    ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- 7. Table: expenses
-- ---------------------------------------------------------------------------
CREATE TABLE public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receipt_id UUID,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  merchant_name TEXT,
  merchant_address TEXT,
  receipt_number TEXT,
  transaction_date DATE,
  description TEXT,
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  subtotal NUMERIC(18, 4),
  tax_amount NUMERIC(18, 4),
  discount_amount NUMERIC(18, 4),
  total_amount NUMERIC(18, 4),
  payment_method TEXT,
  status public.expense_status NOT NULL DEFAULT 'draft',
  extraction_method TEXT,
  confidence_metadata JSONB,
  validation_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_expenses_id_user UNIQUE (id, user_id),
  CONSTRAINT uq_expenses_id_user_currency UNIQUE (id, user_id, currency),
  -- Deleting a receipt detaches it without destroying verified financial records.
  CONSTRAINT fk_expenses_receipt_owner
    FOREIGN KEY (receipt_id, user_id)
    REFERENCES public.receipts(id, user_id)
    ON DELETE SET NULL
);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Table: expense_items
-- ---------------------------------------------------------------------------
CREATE TABLE public.expense_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expense_id UUID NOT NULL,
  item_name TEXT NOT NULL,
  quantity NUMERIC(12, 4),
  unit_price NUMERIC(18, 4),
  tax_amount NUMERIC(18, 4),
  total_price NUMERIC(18, 4),
  position INTEGER NOT NULL DEFAULT 0,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_expense_items_expense_owner
    FOREIGN KEY (expense_id, user_id)
    REFERENCES public.expenses(id, user_id)
    ON DELETE CASCADE
);

CREATE TRIGGER trg_expense_items_updated_at
  BEFORE UPDATE ON public.expense_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 9. Table: reports
-- ---------------------------------------------------------------------------
CREATE TABLE public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_name TEXT NOT NULL,
  report_number TEXT NOT NULL,
  description TEXT,
  period_start DATE,
  period_end DATE,
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  total_amount NUMERIC(18, 4) NOT NULL DEFAULT 0,
  total_tax NUMERIC(18, 4),
  expense_count INTEGER NOT NULL DEFAULT 0,
  status public.report_status NOT NULL DEFAULT 'draft',
  pdf_storage_path TEXT,
  excel_storage_path TEXT,
  generated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_reports_id_user_currency UNIQUE (id, user_id, currency)
);

CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 10. Table: report_items
-- ---------------------------------------------------------------------------
CREATE TABLE public.report_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_id UUID NOT NULL,
  expense_id UUID NOT NULL,
  expense_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  amount NUMERIC(18, 4) NOT NULL,
  currency VARCHAR(3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_report_items_report_expense UNIQUE (report_id, expense_id),
  CONSTRAINT fk_report_items_report_owner_currency
    FOREIGN KEY (report_id, user_id, currency)
    REFERENCES public.reports(id, user_id, currency)
    ON DELETE CASCADE,
  -- Prevent deleting an expense that is attached to a report.
  CONSTRAINT fk_report_items_expense_owner_currency
    FOREIGN KEY (expense_id, user_id, currency)
    REFERENCES public.expenses(id, user_id, currency)
    ON DELETE RESTRICT
);

-- ---------------------------------------------------------------------------
-- 11. Table: activity_logs
-- ---------------------------------------------------------------------------
CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  action TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
